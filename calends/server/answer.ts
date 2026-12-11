// An answer to a poll (the panel's form, posted to /_server/answer): a first
// name, yes, if need be or no for every date, a note and an e-mail, both
// optional. Refused once the poll is closed or its date chosen. The answer
// and its marks are kept in SQL; a private link is drawn, shown in the answer
// and e-mailed when an e-mail was left. Its answer is fragments/answered.liquid,
// with the month and the panel as they are now.

import * as mail from "./lib/mail.ts";
import { answersOf, closesAt, linkOf, ownPage, readAll, readFields, viewOf, writeMarks } from "./lib/poll.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "answered";
// A household often answers on one device, one after the other.
export const limit = "10/10m";

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const { club, polls } = await readAll(context);
  const poll = polls.find((p) => p.id === one(fields.poll));
  if (!poll) return { problems: ["This poll isn't on the site any more."] };
  const before = viewOf(club, poll, await answersOf(context.sql, poll.id), now);
  if (poll.chosen) return { problems: [`The date is chosen: ${before.lead.text}`] };
  if (now >= closesAt(poll, club)) return { problems: [`Answers closed on ${before.closes_label}.`] };

  const read = readFields(fields, poll, before.dates);
  if (read.problems.length) return { problems: read.problems };

  const token = crypto.randomUUID();
  const origin = context.request ? new URL(context.request.url).origin : undefined;
  await context.sql.run(
    "INSERT INTO answers (poll, name, note, email, token, origin, created) VALUES (?, ?, ?, ?, ?, ?, ?)",
    poll.id,
    read.name,
    read.note || null,
    read.email || null,
    token,
    origin ?? null,
    now.toISOString(),
  );
  const row = await context.sql.get("SELECT id FROM answers WHERE token = ?", token);
  await writeMarks(context.sql, Number(row!.id), read.marks);

  const link = linkOf(origin, token);
  const emailed = read.email
    ? await mail.yourLink(context.env, club, poll, before.closes_label, { name: read.name, email: read.email }, link)
    : false;
  const view = viewOf(club, poll, await answersOf(context.sql, poll.id), now, {
    selected: one(fields.date),
    others: polls,
    url: ownPage(one(fields.url)),
  });
  return { name: read.name, link, token, emailed, email: read.email, changed: false, poll: view };
}
