// Each hour, the list keeper. Before a session's waiting list stops moving
// (the day before, at the event's `list_closes`, 18:00 unless it says
// otherwise), it moves people up wherever the organizer added places. Once it
// has stopped, until the session starts, it reminds each person registered,
// once: the time, the room, and the link to free their place for the next
// person waiting. Run twice, it does nothing more the second time.

import { fill, rankOf } from "./lib/line.ts";
import { addresses, byRegistration } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { registrationOf, tellMovedUp } from "./lib/registrations.ts";
import { snapshot } from "./lib/sessions.ts";
import type { Context } from "./lib/types.ts";

// Each hour on the hour: whatever hour the list closes, and whatever zone the server is in.
export const schedule = "0 * * * *";

export async function task(context: Context) {
  const now = new Date();
  const { event, sessions } = await snapshot(context, now);
  let reminded = 0;
  let moved = 0;
  for (const session of sessions) {
    if (session.started || session.closed) continue;
    if (!session.frozen) {
      for (const kind of session.kinds) {
        const ids = await fill(context, session.id, kind.id);
        moved += (await tellMovedUp(context, ids, event, session, kind)).length;
      }
      continue;
    }
    const people = (await context.data.list("registrations"))
      .map(registrationOf)
      .filter((r) => r.session === session.id && r.status === "registered");
    for (const person of people) {
      const kind = session.kinds.find((k) => k.id === person.kind);
      const link = await byRegistration(context.sql, person.id);
      // Waiting is the list's to say, whatever the record says: nobody waiting is reminded.
      if (!kind || link?.canceled || (await rankOf(context.sql, person.id))) continue;
      // Claimed before it is sent: two runs at once remind once.
      const { changes } = await context.sql.run(
        "INSERT OR IGNORE INTO reminded (registration, at) VALUES (?, ?)",
        person.id,
        now.toISOString(),
      );
      if (!changes) continue;
      await mail.reminder(context.env, event, session, kind, person, link && addresses(link.origin, link.token));
      reminded++;
    }
  }
  return { reminded, moved };
}
