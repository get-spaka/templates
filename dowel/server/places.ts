// The sessions and their places, for the pages: {% load places %} gives
// `places.next`, the next session, and `places.later`, those after it;
// {% load places session: record.id %} gives `places.session`, one session.
// Each kind of place has its total, taken, left and waiting, and `state`:
// open, last (one place left), full (the waiting list) or closed. A session
// says whether it is open, frozen (its waiting list stopped moving the day
// before at the event's hour), started or past. Each kind of the sessions to
// come has its `stack` too, the people registered (server/lib/people.ts).

import { addStacks } from "./lib/people.ts";
import { oneSession, snapshot } from "./lib/sessions.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { session?: string }, context: Context) {
  if (args.session) {
    const { session } = await oneSession(context, String(args.session));
    await addStacks(context.data, [session]);
    return { session: session ?? null };
  }
  const { sessions } = await snapshot(context);
  const ahead = sessions.filter((s) => !s.past);
  await addStacks(context.data, ahead);
  return { next: ahead[0] ?? null, later: ahead.slice(1), past: sessions.filter((s) => s.past).reverse() };
}
