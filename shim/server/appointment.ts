// The private link's page (/appointment?t=<token>): {% load appointment token:
// params.t %} gives the appointment it opens and where it stands — `open`
// (it can be moved or canceled), `locked` (past the cutoff: call), `past`,
// `canceled` — or `unknown`, revealing nothing else.

import { describe, find } from "./lib/state.ts";
import { readStudio } from "./lib/studio.ts";
import { monthDay } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { token?: string }, { data, sql }: Context) {
  const studio = await readStudio(data);
  const found = await find(sql, data, studio, args.token);
  if (found.state === "unknown") return { state: "unknown", person: studio.first };
  const { page } = describe(studio, found);
  return { ...page, state: found.state, token: found.token, on: monthDay(found.start.slice(0, 10)) };
}
