// A booking, posted from the booking panel's second step (/_server/book): the time is checked
// against the rules, then its quarters, its time kept free after included,
// are held in one statement that refuses any quarter already held, so two
// people sending the same time at once never both get it. Then the record is
// added to `appointments` (with its start and status, the maker's fields),
// the private link drawn, and the two e-mails sent. A time taken meanwhile is
// answered with that day's free times again. Its answer is fragments/booked.liquid.

import { answerOf, conflict, fieldsOf, one, timeProblem } from "./lib/answers.ts";
import { hold, newToken } from "./lib/appointments.ts";
import { confirmation, notice } from "./lib/mail.ts";
import { readStudio } from "./lib/studio.ts";
import { readKey } from "./lib/time.ts";
import type { Context, Fields } from "./lib/types.ts";
import { bounds, place, readTaken } from "./lib/week.ts";

export const answer = "booked";

export async function action(fields: Fields, { data, sql, env, request }: Context) {
  const studio = await readStudio(data);
  const service = studio.services.find((s) => s.id === one(fields.service));
  if (!service) return { problems: ["Choose a service first."] };
  const sent = fieldsOf(fields);
  const missing = [
    !sent.name && "Your name is required.",
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sent.email) && "Your e-mail doesn't look right.",
  ].filter((p): p is string => !!p);
  if (missing.length) return { problems: missing };
  const start = readKey(one(fields.start));
  if (!start) return { problems: ["Choose a time first."] };

  const b = bounds(new Date(), studio);
  const taken = await readTaken(sql, start.date, start.date);
  const placed = place(start.date, start.minutes, service, studio, b, taken);
  if (!placed.ok) {
    if (placed.why === "taken" || placed.why === "overlap")
      return conflict({ why: placed.why, start, service, studio, b, taken, sent, action: "book" });
    return { problems: [timeProblem(placed.why, start, studio)] };
  }

  const claim = `pending-${newToken()}`;
  if (!(await hold(sql, placed.keys, claim))) {
    const now = await readTaken(sql, start.date, start.date);
    return conflict({ why: "taken", start, service, studio, b, taken: now, sent, action: "book" });
  }
  const added = await data.add("appointments", {
    name: sent.name,
    email: sent.email,
    phone: sent.phone || undefined,
    note: sent.note || undefined,
    service: service.id,
    start: placed.keys[0],
    status: "booked",
  });
  if ("problems" in added) {
    await sql.run("DELETE FROM holds WHERE appointment = ?", claim);
    return { problems: added.problems };
  }
  await sql.run("UPDATE holds SET appointment = ? WHERE appointment = ?", added.id, claim);
  const token = newToken();
  const origin = request ? new URL(request.url).origin : "";
  await sql.run(
    "INSERT INTO links (token, appointment, origin, created) VALUES (?, ?, ?, ?)",
    token,
    added.id,
    origin,
    new Date().toISOString(),
  );

  const about = answerOf({ studio, service, start: placed.keys[0]!, token, origin, ...sent });
  const mailed = await confirmation(env, studio, about.mail);
  await notice(env, studio, about.mail);
  return { ...about.page, booked: true, mailed };
}
