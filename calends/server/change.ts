// A changed answer (the private link's form, posted to /_server/change): the
// same fields as an answer, with the link's token. Its marks are replaced in
// one statement and its name, note and e-mail with them. Refused once the
// poll is closed or its date chosen. Its answer is fragments/answered.liquid.

import { answersOf, byToken, closesAt, linkOf, ownPage, readAll, readFields, viewOf, writeMarks } from "./lib/poll.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "answered";
export const limit = "20/10m";

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const mine = await byToken(context.sql, one(fields.t));
  if (!mine) return { problems: ["This link doesn't match an answer. Check the e-mail you got."] };
  const { club, polls } = await readAll(context);
  const poll = polls.find((p) => p.id === mine.poll);
  if (!poll) return { problems: ["This poll isn't on the site any more."] };
  const before = viewOf(club, poll, await answersOf(context.sql, poll.id), now);
  if (poll.chosen) return { problems: [`The date is chosen: ${before.lead.text}`] };
  if (now >= closesAt(poll, club)) return { problems: [`Answers closed on ${before.closes_label}.`] };

  const read = readFields(fields, poll, before.dates);
  if (read.problems.length) return { problems: read.problems };
  await context.sql.run(
    "UPDATE answers SET name = ?, note = ?, email = ?, changed = ? WHERE id = ?",
    read.name,
    read.note || null,
    read.email || null,
    now.toISOString(),
    mine.id,
  );
  await writeMarks(context.sql, mine.id, read.marks);
  const origin = context.request ? new URL(context.request.url).origin : undefined;
  const view = viewOf(club, poll, await answersOf(context.sql, poll.id), now, {
    selected: one(fields.date),
    others: polls,
    url: ownPage(one(fields.url)),
  });
  return {
    name: read.name,
    link: linkOf(origin, mine.token),
    token: mine.token,
    emailed: false,
    email: read.email,
    changed: true,
    poll: view,
  };
}
