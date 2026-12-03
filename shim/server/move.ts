// Moving an appointment from its private link (/_server/move): refused past
// the cutoff, read from the time it holds; otherwise the new time is checked
// like a booking, the quarters it adds are held in one statement, and the
// ones it leaves are let go. The record's start follows (data.set), and both
// the rider and the studio are told. Its answer is fragments/moved.liquid.

import { conflict, one, timeProblem } from "./lib/answers.ts";
import { hold } from "./lib/appointments.ts";
import { moved } from "./lib/mail.ts";
import { describe, find, pastCutoff, tooLate, unknownLink } from "./lib/state.ts";
import { readStudio } from "./lib/studio.ts";
import { quarterKey, readKey } from "./lib/time.ts";
import type { Context, Fields } from "./lib/types.ts";
import { bounds, place, readTaken } from "./lib/week.ts";

export const answer = "moved";

export async function action(fields: Fields, { data, sql, env, request }: Context) {
  const studio = await readStudio(data);
  const token = one(fields.t);
  if (await pastCutoff(sql, studio, token)) return { problems: [tooLate(studio)] };
  const found = await find(sql, data, studio, token);
  if (found.state === "unknown") return { problems: [unknownLink(studio)] };
  if (found.state === "canceled") return { problems: ["This appointment was canceled: book a new time instead."] };
  if (found.state !== "open") return { problems: [tooLate(studio)] };
  const start = readKey(one(fields.start));
  if (!start) return { problems: ["Choose a new time on one of the rulers."] };
  if (quarterKey(start.date, start.minutes) === found.start)
    return { problems: ["That's the time you have already: choose another."] };

  const b = bounds(new Date(), studio);
  const taken = await readTaken(sql, start.date, start.date, found.id);
  const placed = place(start.date, start.minutes, found.service, studio, b, taken);
  if (!placed.ok) {
    if (placed.why === "taken" || placed.why === "overlap")
      return conflict({ why: placed.why, start, service: found.service, studio, b, taken, action: "move", token });
    return { problems: [timeProblem(placed.why, start, studio)] };
  }
  const own = new Set(
    (await sql.all("SELECT quarter FROM holds WHERE appointment = ?", found.id)).map((r) => String(r.quarter)),
  );
  if (
    !(await hold(
      sql,
      placed.keys.filter((k) => !own.has(k)),
      found.id,
    ))
  ) {
    const now = await readTaken(sql, start.date, start.date, found.id);
    return conflict({ why: "taken", start, service: found.service, studio, b, taken: now, action: "move", token });
  }
  await sql.run(
    "DELETE FROM holds WHERE appointment = ? AND (quarter < ? OR quarter > ?)",
    found.id,
    placed.keys[0],
    placed.keys.at(-1),
  );
  await data.set("appointments", found.id, { start: placed.keys[0] });
  await sql.run("DELETE FROM reminded WHERE appointment = ?", found.id);

  const was = describe(studio, found).page.when;
  const now = describe(studio, { ...found, start: placed.keys[0]! }, request ? new URL(request.url).origin : undefined);
  const mailed = await moved(env, studio, now.mail, was);
  return { ...now.page, moved: true, was, mailed };
}
