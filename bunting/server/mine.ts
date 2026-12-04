// The private link's page (/mine?t=<token>): {% load mine token: params.t %}
// gives the person's first name and the rows they're in (`spots`), each with
// its sign-up's id, for stepping out. A token it does not know opens nothing,
// and says nothing else (`found` is false).

import { byToken } from "./lib/links.ts";
import { snapshot } from "./lib/sheet.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { token?: string }, context: Context) {
  const token = String(args.token ?? "").trim();
  const link = token ? await byToken(context.sql, token) : undefined;
  if (!link) return { found: false };
  const { party, rows, signups } = await snapshot(context);
  const theirs = signups.filter((s) => s.email === link.email.toLowerCase());
  const groupsOrder = rows.map((r) => r.id);
  const spots = theirs
    .map((s) => {
      const row = rows.find((r) => r.id === s.need);
      return row ? { signup: s.id, note: s.note, row: { ...row, yours: true } } : undefined;
    })
    .filter((s) => s !== undefined)
    .sort((a, b) => groupsOrder.indexOf(a.row.id) - groupsOrder.indexOf(b.row.id));
  return {
    found: true,
    token: link.token,
    first_name: theirs[0]?.name.split(" ")[0] ?? "",
    spots,
    can_step_out: party.open && !party.started,
    party,
  };
}
