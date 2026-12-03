// A cancellation, from the private link's page (posted to /_server/cancel
// with the link's token): a registered place passes straight to the first
// person waiting for that kind, who is told, until the day before's hour;
// after it, the place stays free for whoever walks in. Someone waiting simply
// leaves the list, and those behind move up. The record says canceled either
// way. Its answer is fragments/canceled.liquid.

import { giveBack, leave, passOn } from "./lib/line.ts";
import { addresses, byToken, markCanceled } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { findRegistration, tellMovedUp } from "./lib/registrations.ts";
import { snapshot } from "./lib/sessions.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "canceled";

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const token = one(fields.t);
  const link = token ? await byToken(context.sql, token) : undefined;
  const person = link ? await findRegistration(context.data, link.registration) : undefined;
  if (!link || !person)
    return { problems: ["This link opens nothing. The right one is in the e-mail you got when you registered."] };
  const { event, sessions } = await snapshot(context, now);
  const session = sessions.find((s) => s.id === person.session);
  const kind = session?.kinds.find((k) => k.id === person.kind);
  if (!session || !kind) return { problems: ["This session isn't on the list any more."] };
  const shown = (was: string, moved = false) => ({
    was,
    moved_up: moved,
    frozen: session.frozen,
    session: {
      id: session.id,
      url: session.url,
      date_label: session.date_label,
      month: session.month,
      day: session.day,
    },
    kind: { id: kind.id, label: kind.label },
  });
  if (link.canceled || person.status === "canceled") return shown("canceled");
  if (session.started) return { problems: [`${session.date_label} has started: there is nothing to cancel now.`] };
  // One request cancels, even when the button is pressed twice.
  if (!(await markCanceled(context.sql, link.token, now))) return shown("canceled");

  const wasWaiting = await leave(context.sql, person.id);
  const moved: string[] = [];
  if (!wasWaiting) {
    const next = session.frozen ? undefined : await passOn(context, session.id, kind.id);
    if (next) moved.push(next);
    else await giveBack(context.sql, session.id, kind.id);
  }
  try {
    await context.data.set("registrations", person.id, { status: "canceled" });
  } catch {
    // Deleted meanwhile in the Content tab: the link says canceled all the same.
  }

  const fresh = (await snapshot(context, now)).sessions.find((s) => s.id === session.id) ?? session;
  const freshKind = fresh.kinds.find((k) => k.id === kind.id) ?? kind;
  const told = await tellMovedUp(context, moved, event, fresh, freshKind);
  const origin = link.origin ?? (context.request ? new URL(context.request.url).origin : undefined);
  await mail.notice(
    context.env,
    event,
    fresh,
    wasWaiting ? "left" : "canceled",
    person,
    freshKind,
    addresses(origin, link.token),
    told,
  );
  return shown(wasWaiting ? "waiting" : "registered", moved.length > 0);
}
