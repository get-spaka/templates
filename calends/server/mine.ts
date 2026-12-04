// The private link's page (/answer?t=<token>): {% load mine token: params.t %}
// gives the answer it opens, its poll's id and its marks by date, to fill the
// form. A token it does not know opens nothing, and says nothing else
// (`found` is false).

import { byToken, fieldOf } from "./lib/poll.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { token?: string }, context: Context) {
  const token = String(args.token ?? "").trim();
  const answer = token ? await byToken(context.sql, token) : undefined;
  if (!answer) return { found: false };
  const polls = await context.data.list("polls");
  if (!polls.some((p) => String(p.id) === answer.poll)) return { found: false };
  // The marks by the form's field names, as the form reads them.
  const marks: Record<string, string> = {};
  for (const [option, value] of Object.entries(answer.marks)) marks[fieldOf(option)] = value;
  return {
    found: true,
    token: answer.token,
    poll: answer.poll,
    name: answer.name,
    note: answer.note,
    email: answer.email,
    marks,
  };
}
