// Each hour, the announcer. For a poll whose date the host has chosen (its
// record's `chosen`) and that was not announced yet, one e-mail to each person
// who answered with an e-mail, then the poll noted in `announced` and those
// e-mails deleted. Run twice, it does nothing more the second time.

import * as mail from "./lib/mail.ts";
import { answersOf, readAll, viewOf } from "./lib/poll.ts";
import type { Context } from "./lib/types.ts";

export const schedule = "0 * * * *";

export async function task(context: Context) {
  const now = new Date();
  const { club, polls } = await readAll(context);
  let told = 0;
  let announced = 0;
  for (const poll of polls) {
    if (!poll.chosen) continue;
    // Claimed before it is sent: two runs at once announce once.
    const { changes } = await context.sql.run(
      "INSERT OR IGNORE INTO announced (poll, option, at) VALUES (?, ?, ?)",
      poll.id,
      poll.chosen,
      now.toISOString(),
    );
    if (!changes) continue;
    announced++;
    const answers = await answersOf(context.sql, poll.id);
    const view = viewOf(club, poll, answers, now);
    const date = view.chosen!;
    const rows = await context.sql.all(
      "SELECT name, email, origin FROM answers WHERE poll = ? AND email IS NOT NULL AND email != ''",
      poll.id,
    );
    for (const row of rows) {
      const origin = row.origin ? String(row.origin) : "";
      await mail.theDate(
        context.env,
        club,
        poll,
        date,
        { name: String(row.name), email: String(row.email) },
        {
          page: `${origin}/polls/${encodeURIComponent(poll.id)}`,
          calendar: `${origin}${view.calendar}`,
        },
      );
      told++;
    }
    // The e-mails were left for this one message: forgotten once it is sent.
    await context.sql.run("UPDATE answers SET email = NULL WHERE poll = ?", poll.id);
  }
  return { announced, told };
}
