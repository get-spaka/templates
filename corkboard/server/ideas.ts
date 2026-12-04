// The board (pages/index.liquid, fragments/board.liquid): {% load ideas status:
// params.status, sort: params.sort, idea: params.idea, voter: params.voter %}
// gives the approved ideas with their votes, filtered by status and sorted,
// the chips with each status's count, and the chosen idea for the detail (the
// one asked for, else the first in the list). With `voter`, the ideas this
// browser voted for are `counted`. With `q`, `similar`: up to three ideas
// whose titles share words with it (fragments/similar.liquid).

import { chips, ideas, STATUSES, similar, sorted, sortOf, voterOf } from "./lib/board.ts";
import type { Context } from "./lib/types.ts";

type Args = { status?: string; sort?: string; idea?: string; voter?: string; q?: string };

export async function load(args: Args, context: Context) {
  const voter = voterOf(args.voter);
  const { ideas: all, statuses } = await ideas(context, voter);
  const status = (STATUSES as readonly string[]).includes(String(args.status ?? "")) ? String(args.status) : "";
  const sort = sortOf(args.sort);
  const shown = sorted(status ? all.filter((i) => i.status === status) : all, sort);
  const chosen = all.find((i) => i.id === String(args.idea ?? "")) ?? shown[0] ?? null;
  const bar = chips(all, statuses, status);
  return {
    ideas: shown,
    chips: bar,
    chip: bar.find((c) => c.on) ?? bar[0],
    status,
    sort,
    total: all.length,
    chosen,
    similar: args.q ? similar(all, String(args.q)) : [],
  };
}
