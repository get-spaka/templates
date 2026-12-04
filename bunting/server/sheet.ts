// The sheet, for the pages: {% load sheet show: params.show, t: params.t, take: params.take %}
// gives `sheet.party` (its labels: when, where, short_date…), `sheet.groups`
// (each with `needed` and its `rows`), `sheet.tally` (the pennants) and
// `sheet.open`, the row opened with its fields: the one in ?take=, or, with
// none asked, the first row no one has taken yet. `show` filters the rows:
// all, open (rows with a spot left) or mine (the rows of the private link in
// `t`, which `sheet.you` then names).

import { byToken } from "./lib/links.ts";
import { snapshot } from "./lib/sheet.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { show?: string; t?: string; take?: string }, context: Context) {
  const { party, groups, tally, signups } = await snapshot(context);
  const show = args.show === "open" || args.show === "mine" ? args.show : "all";
  const token = String(args.t ?? "").trim();
  const link = token ? await byToken(context.sql, token) : undefined;
  const theirs = link ? signups.filter((s) => s.email === link.email.toLowerCase()) : [];
  const yours = new Set(theirs.map((s) => s.need));
  const shown = groups
    .map((g) => ({
      ...g,
      rows: g.rows
        .filter((r) => (show === "open" ? !r.full : show === "mine" ? yours.has(r.id) : true))
        .map((r) => ({ ...r, yours: yours.has(r.id) })),
    }))
    .filter((g) => g.rows.length);
  const rows = shown.flatMap((g) => g.rows);
  const asked = String(args.take ?? "");
  let open = rows.find((r) => r.id === asked && r.state === "open")?.id ?? "";
  if (!asked && show !== "mine") open = rows.find((r) => r.state === "open" && r.taken === 0)?.id ?? "";
  return {
    party,
    groups: shown,
    tally,
    show,
    open,
    token: link ? link.token : "",
    you: link ? { first_name: theirs[0]?.name ?? "", rows: theirs.length } : null,
    all_full: groups.every((g) => g.rows.every((r) => r.full)),
  };
}
