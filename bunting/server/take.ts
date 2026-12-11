// Taking a spot (a row's fields, posted to /_server/take): the spot is taken
// in SQL, in one statement that never passes the row's cap, so two neighbors
// never both get the last one. The sign-up is a record of Sign-ups, which the
// organizer reads in the Content tab; the e-mail's private link is made the
// first time it signs up, and the e-mails go (kept in the preview). Its answer,
// fragments/taken.liquid, is the row as it is now, the tally and the group's
// "still needed" with it; when the last spot went meanwhile, the row full and
// saying so.

import { address, linkFor } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { snapshot } from "./lib/sheet.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "taken";
// One neighbor often takes several rows in one visit.
export const limit = "20/10m";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const needId = one(fields.need);
  const name = one(fields.name).replace(/\s+/g, " ");
  const email = one(fields.email).toLowerCase();
  const note = one(fields.note);

  const before = await snapshot(context, now);
  const row = before.rows.find((r) => r.id === needId);
  if (!row) return { problems: ["That row isn't on the sheet any more."] };
  if (!before.party.open) return { problems: ["The party's over: the sheet is closed."] };
  const problems: string[] = [];
  if (!name) problems.push("Write your first name.");
  if (!EMAIL.test(email)) problems.push("Write your e-mail, for your link to step out.");
  if (problems.length) return { problems };
  if (before.signups.some((s) => s.need === row.id && s.email === email))
    return { problems: [`You're already down for this one, ${name.split(" ")[0]}.`] };

  const { changes } = await context.sql.run(
    "UPDATE takes SET taken = taken + 1, reopened = MAX(0, reopened - 1) WHERE need = ? AND taken < cap",
    row.id,
  );
  if (!changes) {
    // The last spot went meanwhile: the row as it is now, full.
    const fresh = await snapshot(context, now);
    const full = fresh.rows.find((r) => r.id === row.id) ?? row;
    const group = fresh.groups.find((g) => g.id === row.group);
    return {
      got: false,
      row: { ...full, yours: false },
      group,
      first: group?.rows[0]?.id === row.id,
      tally: fresh.tally,
    };
  }
  const added = await context.data.add("signups", { name, email, need: row.id, note });
  if ("problems" in added) {
    await context.sql.run("UPDATE takes SET taken = taken - 1 WHERE need = ? AND taken > 0", row.id);
    return { problems: added.problems };
  }
  const origin = context.request ? new URL(context.request.url).origin : undefined;
  const link = await linkFor(context.sql, email, origin, now);
  // The sheet shows the other names as the records give them, escaped for the page: this one too.
  const after = await snapshot(context, now, { id: added.id, name: escapeText(name) });
  const fresh = after.rows.find((r) => r.id === row.id) ?? row;
  const url = address(origin, link.token);
  const person = { name, email, note };
  const mailed = await mail.youreIn(context.env, after.party, fresh, person, url);
  await mail.notice(context.env, after.party, "in", person, fresh, after.tally);
  const group = after.groups.find((g) => g.id === row.group);
  return {
    got: true,
    first_name: name.split(" ")[0],
    row: { ...fresh, yours: true },
    group,
    first: group?.rows[0]?.id === row.id,
    tally: after.tally,
    link: link.fresh ? url : "",
    mailed,
  };
}

/** Text written into the page as text: "<b>" shows as "<b>". */
function escapeText(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
