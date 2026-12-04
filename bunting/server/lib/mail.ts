// The e-mails, through Spaka's e-mail plugin: kept and shown in the preview,
// never sent there (Q642); sent once the organizer connects Resend or
// Postmark. Without a key nothing leaves, and the page has said all of it.

import { send } from "@get-spaka/email";
import type { PartyState, Row } from "./sheet.ts";

type Env = Record<string, string | undefined>;

const lines = (...parts: (string | false | undefined)[]) =>
  parts.filter((p) => p !== false && p !== undefined).join("\n");
const where = (party: PartyState) => [party.place, party.town].filter(Boolean).join(", ");
const signed = (party: PartyState) => party.organizer || party.name;

/** Sends, whatever the service answers: true only when it left. An e-mail that cannot leave never stops a sign-up. */
async function deliver(env: Env, to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!to) return false;
  try {
    const sent = await send({ to, subject, text, ...(replyTo ? { replyTo } : {}) }, env);
    return sent.sent === true;
  } catch {
    return false;
  }
}

/** "You're in", for each row taken. */
export function youreIn(
  env: Env,
  party: PartyState,
  row: Row,
  person: { name: string; email: string; note: string },
  link: string,
) {
  return deliver(
    env,
    person.email,
    `You're in: ${row.label}, ${party.short_date}`,
    lines(
      `Hi ${person.name},`,
      "",
      `You're on ${row.label.charAt(0).toLowerCase() + row.label.slice(1)}${row.time ? `, ${row.time}` : ""}, ${party.weekday} ${party.month} ${party.day}, at the ${party.name}.`,
      person.note && `You said you'd bring: ${person.note}`,
      "",
      `Where: ${where(party)}. The party runs ${party.hours}.`,
      "",
      "Plans change. Step out of any of your spots here, and the row opens again for a neighbor:",
      link,
      "",
      "Thanks,",
      signed(party),
    ),
    party.email,
  );
}

/** The day before: all of a person's rows, once. */
export function reminder(
  env: Env,
  party: PartyState,
  person: { name: string; email: string },
  rows: { title: string; note: string }[],
  link?: string,
) {
  return deliver(
    env,
    person.email,
    `Tomorrow: ${party.name}`,
    lines(
      `Hi ${person.name},`,
      "",
      `See you tomorrow, ${party.when}, ${where(party)}. You're down for:`,
      ...rows.map((r) => `- ${r.title}${r.note ? ` (${r.note})` : ""}`),
      "",
      link
        ? "Can't make it after all? Step out here, so a neighbor can take your spot:"
        : "Can't make it after all? Reply to this e-mail.",
      link,
      "",
      signed(party),
    ),
    party.email,
  );
}

/** The organizer's notice, for each take and each step-out: who, which row, the count now. */
export function notice(
  env: Env,
  party: PartyState,
  change: "in" | "out",
  person: { name: string; email: string; note: string },
  row: Row,
  tally: { taken: number; total: number },
) {
  return deliver(
    env,
    party.email,
    `${change === "in" ? "New sign-up" : "Stepped out"}: ${person.name}, ${row.title}`,
    lines(
      change === "in"
        ? `${person.name} <${person.email}> signed up for ${row.title}.`
        : `${person.name} <${person.email}> stepped out of ${row.title}. The row is open again.`,
      person.note && `\n"${person.note}"`,
      "",
      `${row.title}: ${row.taken} of ${row.cap}.`,
      `The whole sheet: ${tally.taken} of ${tally.total} spots taken.`,
    ),
    person.email,
  );
}
