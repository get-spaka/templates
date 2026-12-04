// Stepping out of a row, from the private link's page (posted to
// /_server/step-out with the link's token and the sign-up's id): the spot goes
// back to the row, which shows "1 spot open again" until someone takes it; the
// record says stepped-out; the organizer is told. Pressed twice, it steps out
// once. Its answer is fragments/stepped-out.liquid.

import { byToken } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { signupOf, snapshot } from "./lib/sheet.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "stepped-out";
export const limit = "20/10m";

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const link = await byToken(context.sql, one(fields.t));
  const id = one(fields.signup);
  const record = link ? (await context.data.list("signups")).find((r) => String(r.id) === id) : undefined;
  const person = record ? signupOf(record) : undefined;
  if (!link || !person || person.email !== link.email.toLowerCase())
    return { problems: ["This link doesn't match that spot. Check the e-mail you got when you signed up."] };
  const before = await snapshot(context, now);
  const row = before.rows.find((r) => r.id === person.need);
  if (!row) return { problems: ["That row isn't on the sheet any more."] };
  const shown = (fresh = row) => ({ signup: id, row: { ...fresh, yours: false }, token: link.token });
  if (person.status !== "in") return shown();
  if (before.party.started)
    return { problems: [`The party has started: tell ${before.party.organizer || "the organizer"} in person.`] };
  // One request steps out, even when the button is pressed twice.
  const { changes } = await context.sql.run(
    "INSERT OR IGNORE INTO stepped (signup, at) VALUES (?, ?)",
    id,
    now.toISOString(),
  );
  if (!changes) return shown();
  await context.sql.run(
    "UPDATE takes SET taken = taken - 1, reopened = reopened + 1 WHERE need = ? AND taken > 0",
    row.id,
  );
  try {
    await context.data.set("signups", id, { status: "stepped-out" });
  } catch {
    // Deleted meanwhile in the Content tab: the spot is free all the same.
  }
  const after = await snapshot(context, now);
  const fresh = after.rows.find((r) => r.id === row.id) ?? row;
  await mail.notice(context.env, after.party, "out", person, fresh, after.tally);
  return shown(fresh);
}
