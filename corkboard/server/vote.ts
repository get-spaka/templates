// A vote (a vote button, posted to /_server/vote): one per idea from each
// browser, the browser's voter id added by scripts/voter.js. The vote is one
// INSERT OR IGNORE on the votes table's key, so a second click from the same
// browser changes nothing and two votes at once both count. Its answer is
// fragments/voted.liquid: the button counted, wherever the idea shows.

import { ideas, voterOf } from "./lib/board.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "voted";
// Several ideas voted for in one visit: thirty votes in ten minutes (Q633).
export const limit = "30/10m";

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const voter = voterOf(one(fields.voter));
  if (!voter) return { problems: ["Your browser didn't send its vote. Turn on JavaScript to vote."] };
  const id = one(fields.idea);
  const { ideas: all } = await ideas(context);
  const idea = all.find((i) => i.id === id);
  if (!idea) return { problems: ["That idea isn't on the board any more."] };
  await context.sql.run(
    "INSERT OR IGNORE INTO votes (idea, voter, at) VALUES (?, ?, ?)",
    idea.id,
    voter,
    new Date().toISOString(),
  );
  const row = await context.sql.get("SELECT COUNT(*) AS n FROM votes WHERE idea = ?", idea.id);
  const place = ["row", "detail", "similar"].includes(one(fields.place)) ? one(fields.place) : "row";
  return { idea: { ...idea, count: Number(row?.n ?? 0), counted: true }, place };
}
