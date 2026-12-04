// Each hour, the reminder: from 18:00 the day before the party, at the
// party's place, until it starts, each person who is in gets one e-mail
// listing all their rows with their times, and the link to step out. Run
// twice, it does nothing more the second time.

import { address, byEmail } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { snapshot, timesOf } from "./lib/sheet.ts";
import { addDays, instantAt } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

// Each hour on the hour: the day before's 18:00 at the party's place, whatever zone the server is in.
export const schedule = "0 * * * *";

/** When the reminders go: the day before the party, at this hour of its place. */
const REMIND_AT = "18:00";

export async function task(context: Context) {
  const now = new Date();
  const { party, rows, signups } = await snapshot(context, now);
  if (!party.date) return { reminded: 0 };
  const from = instantAt(addDays(party.date, -1), REMIND_AT, party.timezone);
  if (now < from || now >= timesOf(party).starts) return { reminded: 0 };
  const people = new Map<string, typeof signups>();
  for (const s of signups) people.set(s.email, [...(people.get(s.email) ?? []), s]);
  let reminded = 0;
  for (const [email, theirs] of people) {
    // Claimed before it is sent: two runs at once remind once.
    const { changes } = await context.sql.run(
      "INSERT OR IGNORE INTO reminded (email, at) VALUES (?, ?)",
      email,
      now.toISOString(),
    );
    if (!changes) continue;
    const order = rows.map((r) => r.id);
    const list = theirs
      .slice()
      .sort((a, b) => order.indexOf(a.need) - order.indexOf(b.need))
      .map((s) => ({ title: rows.find((r) => r.id === s.need)?.title ?? s.need, note: s.note }));
    const link = await byEmail(context.sql, email);
    await mail.reminder(
      context.env,
      party,
      { name: theirs[0]!.name.split(" ")[0] ?? "", email },
      list,
      link && address(link.origin, link.token),
    );
    reminded++;
  }
  return { reminded };
}
