// An idea proposed (pages/propose.liquid, posted to /_server/propose): a record
// of Ideas, waiting until the maker reads and approves it in the Content tab
// (review: true). A private link is drawn, the author's e-mail kept beside it
// and never in the record; the library is told, and the author too if they
// left an e-mail (kept in the preview). Its answer is fragments/proposed.liquid.

import { address, newLink } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "proposed";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const title = one(fields.title).replace(/\s+/g, " ");
  const details = one(fields.details);
  const name = one(fields.name).replace(/\s+/g, " ");
  const email = one(fields.email);
  const problems: string[] = [];
  if (!title) problems.push("Write your idea in a line.");
  else if (title.length > 120)
    problems.push("Keep your idea's line under 120 characters: the details can say the rest.");
  if (details.length > 2000) problems.push("Keep the details under 2,000 characters.");
  if (email && !EMAIL.test(email))
    problems.push("That e-mail doesn't look right. Leave it empty if you'd rather not give one.");
  if (problems.length) return { problems };

  const added = await context.data.add("ideas", { title, details, name });
  if ("problems" in added) return { problems: added.problems };
  const token = await newLink(context.sql, added.id, { email, title, details }, now);
  const origin = context.request ? new URL(context.request.url).origin : undefined;
  const link = address(origin, token);

  const library = (await context.data.list("library"))[0] ?? {};
  const about = {
    name: String(library.name ?? ""),
    board: String(library.board ?? library.name ?? ""),
    reader: String(library.reader ?? ""),
    email: String(library.email ?? ""),
  };
  const sent = { title, details, name, email };
  await mail.notice(context.env, about, sent, link);
  const emailed = email ? await mail.thanks(context.env, about, sent, link) : false;

  return { link, emailed, email: emailed ? email : "", first_name: name.split(" ")[0] ?? "" };
}
