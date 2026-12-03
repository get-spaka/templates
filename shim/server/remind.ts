// The reminder, each day at 18:00 at the website's time (Q654): one e-mail
// for each booked appointment of the next day at the studio, sent once. It
// goes before the cutoff (12 hours before the earliest opening), so it says
// until when the appointment can still be moved or canceled.
import { cutoffOf, heldStart, tokenOf } from "./lib/appointments.ts";
import { reminder } from "./lib/mail.ts";
import { describe } from "./lib/state.ts";
import { readStudio } from "./lib/studio.ts";
import { addDays, zoned } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

export const schedule = "0 18 * * *";

export async function task({ data, sql, env }: Context) {
  const studio = await readStudio(data);
  const now = new Date();
  const tomorrow = addDays(zoned(now, studio.rules.zone).date, 1);
  let sent = 0;
  for (const record of await data.list("appointments")) {
    if (record.status !== "booked") continue;
    const id = String(record.id);
    const start = (await heldStart(sql, id)) ?? String(record.start ?? "");
    const service = studio.services.find((s) => s.id === String(record.service ?? ""));
    const link = await tokenOf(sql, id);
    if (!start.startsWith(`${tomorrow}T`) || !service || !link) continue;
    // Marked first: run twice, or twice at once, it reminds once.
    const { changes } = await sql.run(
      "INSERT OR IGNORE INTO reminded (appointment, at) VALUES (?, ?)",
      id,
      now.toISOString(),
    );
    if (!changes) continue;
    const { mail } = describe(studio, { state: "open", id, record, service, start, ...link });
    const cutoff = cutoffOf(start, studio);
    await reminder(env, studio, mail, !!cutoff && cutoff.getTime() > now.getTime());
    sent++;
  }
  return { sent };
}
