// The private link's page (/registration?t=<token>): {% load registration
// token: params.t %} gives the registration it opens, its session and, while
// waiting, its rank. A token it does not know opens nothing, and says nothing
// else (`found` is false).

import { rankOf } from "./lib/line.ts";
import { addresses, byToken } from "./lib/links.ts";
import { findRegistration } from "./lib/registrations.ts";
import { oneSession } from "./lib/sessions.ts";
import { ordinal } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { token?: string }, context: Context) {
  const token = String(args.token ?? "").trim();
  const link = token ? await byToken(context.sql, token) : undefined;
  const person = link ? await findRegistration(context.data, link.registration) : undefined;
  if (!link || !person) return { found: false };
  const { session } = await oneSession(context, person.session);
  const kind = session?.kinds.find((k) => k.id === person.kind);
  const rank = await rankOf(context.sql, person.id);
  const status =
    link.canceled || person.status === "canceled"
      ? "canceled"
      : rank
        ? "waiting"
        : person.status === "came"
          ? "came"
          : "registered";
  return {
    found: true,
    token,
    status,
    name: person.name,
    first_name: person.name.split(" ")[0],
    code: person.code,
    answer: person.answer,
    rank: rank ?? 0,
    rank_label: rank ? ordinal(rank) : "",
    kind: kind ?? { id: person.kind, label: person.kind },
    session: session ?? null,
    can_cancel: !!session && !session.started && (status === "registered" || status === "waiting"),
    calendar: addresses(undefined, token).calendar,
  };
}
