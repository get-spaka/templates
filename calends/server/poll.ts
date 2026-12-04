// A poll as the pages draw it: {% load poll %} gives the home page's poll
// (the open one closing first, else the last chosen); {% load poll id:
// record.id %} one poll; `date: params.date` (2027-01-21) the date its panel
// shows, the leading one by default. Each date has its counts (yes, maybe,
// no, can, total), its shade (`step`, 0 to 3), whether it leads, is level
// or chosen, and who said what; `which: "chosen"` gives the last poll whose
// date was chosen instead; the poll has the lead in words, its month
// (`months`, each with its cells) and its past polls.

import { answersOf, currentPoll, readAll, viewOf } from "./lib/poll.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { id?: string; date?: string; url?: string; which?: string }, context: Context) {
  const now = new Date();
  const { club, polls } = await readAll(context);
  const poll = args.id
    ? polls.find((p) => p.id === String(args.id))
    : args.which === "chosen"
      ? polls.filter((p) => p.chosen).sort((a, b) => b.chosen.localeCompare(a.chosen))[0]
      : currentPoll(polls, club, now);
  if (!poll) return null;
  const answers = await answersOf(context.sql, poll.id);
  return viewOf(club, poll, answers, now, {
    selected: args.date ? String(args.date) : undefined,
    others: polls,
    url: args.url ? String(args.url) : undefined,
  });
}
