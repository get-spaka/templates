// The e-mails, through Spaka's e-mail plugin: kept and shown in the preview,
// never sent there (Q642); sent once the organizer connects Resend or
// Postmark. Without a key nothing leaves, and the page has said all of it.

import { send } from "@get-spaka/email";
import type { Event, KindState, SessionState } from "./sessions.ts";
import { ordinal } from "./time.ts";

export type Person = { name: string; email: string; code: string; answer: string };
type Env = Record<string, string | undefined>;

const first = (name: string) => name.split(/\s+/)[0] || name;
const where = (event: Event) => [event.room, event.host, event.address].filter(Boolean).join(", ");
const signed = (event: Event) => [event.organizer, event.host].filter(Boolean).join(", ") || event.name;
const when = (event: Event, session: SessionState) => `${event.name}, ${session.date_label}, ${session.hours}`;
const leaveAtHome = (event: Event) =>
  event.leave_at_home.length ? `Please leave at home: ${event.leave_at_home.join(", ")}.` : "";
const lines = (...parts: (string | false | undefined)[]) =>
  parts.filter((p) => p !== false && p !== undefined).join("\n");

/** Sends, whatever the service answers: an e-mail that cannot leave never stops a registration. */
async function deliver(env: Env, to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!to) return false;
  try {
    const sent = await send({ to, subject, text, ...(replyTo ? { replyTo } : {}) }, env);
    return sent.sent || "kept" in sent;
  } catch {
    return false;
  }
}

export function registered(
  env: Env,
  event: Event,
  session: SessionState,
  kind: KindState,
  person: Person,
  link: { link: string; calendar: string },
) {
  return deliver(
    env,
    person.email,
    `You're registered: ${event.name}, ${session.month} ${session.day}`,
    lines(
      `Hi ${first(person.name)},`,
      "",
      `You have a place at ${when(event, session)}: ${kind.label}.`,
      "",
      `Your code is ${person.code}. Show it at the door, or just say your name.`,
      "",
      `Where: ${where(event)}.`,
      event.directions && `Getting there: ${event.directions}`,
      person.answer && `\nWhat you told us: ${person.answer}`,
      leaveAtHome(event) && `\n${leaveAtHome(event)}`,
      "",
      "Can't come after all? Free your place here, and the next person on the waiting list gets it:",
      link.link,
      "",
      `Add it to your calendar: ${link.calendar}`,
      "",
      `See you ${session.weekday},`,
      signed(event),
    ),
    event.email,
  );
}

export function waiting(
  env: Env,
  event: Event,
  session: SessionState,
  kind: KindState,
  person: Person,
  rank: number,
  link: { link: string },
) {
  return deliver(
    env,
    person.email,
    `You're on the waiting list: ${event.name}, ${session.month} ${session.day}`,
    lines(
      `Hi ${first(person.name)},`,
      "",
      `Every place for "${kind.label}" on ${session.date_label} is taken, so you're ${ordinal(rank)} on the waiting list.`,
      "",
      `You'll move up by yourself if a place opens before ${session.closes_label}, and we'll e-mail you at once. Your code, for when you do: ${person.code}.`,
      "",
      "Changed your mind? Leave the waiting list here, and everyone behind you moves up:",
      link.link,
      "",
      signed(event),
    ),
    event.email,
  );
}

export function movedUp(
  env: Env,
  event: Event,
  session: SessionState,
  kind: KindState,
  person: Person,
  link: { link: string; calendar: string },
) {
  return deliver(
    env,
    person.email,
    `A place opened up: it's yours, ${session.month} ${session.day}`,
    lines(
      `Hi ${first(person.name)},`,
      "",
      `A place opened up for ${event.name}, ${session.date_label}. It's yours: ${kind.label}, ${session.hours}.`,
      "",
      `Your code is ${person.code}. Show it at the door, or just say your name.`,
      `Where: ${where(event)}.`,
      "",
      "Can't come after all? Free it here, and it goes to the next person waiting:",
      link.link,
      "",
      `Add it to your calendar: ${link.calendar}`,
      "",
      signed(event),
    ),
    event.email,
  );
}

export function reminder(
  env: Env,
  event: Event,
  session: SessionState,
  kind: KindState,
  person: Person,
  link?: { link: string },
) {
  return deliver(
    env,
    person.email,
    `Tomorrow at ${session.starts_label}: ${event.name}`,
    lines(
      `Hi ${first(person.name)},`,
      "",
      `See you tomorrow, ${session.date_label}, ${session.hours}: ${where(event)}.`,
      `Your place: ${kind.label}. Your code: ${person.code}.`,
      person.answer && `What you told us: ${person.answer}`,
      leaveAtHome(event) && `\n${leaveAtHome(event)}`,
      "",
      "Can't come after all? Free your place: the next person on the waiting list gets it.",
      link ? link.link : "Reply to this e-mail and we'll free it for you.",
      "",
      signed(event),
    ),
    event.email,
  );
}

export type Change = "registered" | "waiting" | "canceled" | "left";

const heading: Record<Change, string> = {
  registered: "New registration",
  waiting: "On the waiting list",
  canceled: "Canceled",
  left: "Left the waiting list",
};

/** The organizer's notice, for each registration and each cancellation: who, which kind, what they wrote, the counts. */
export function notice(
  env: Env,
  event: Event,
  session: SessionState,
  change: Change,
  person: Person,
  kind: KindState,
  link: { link: string },
  moved: Person[] = [],
) {
  return deliver(
    env,
    event.email,
    `${heading[change]}: ${person.name}, ${session.month} ${session.day}`,
    lines(
      `${heading[change]} for ${session.date_label}: ${person.name} <${person.email}>, ${kind.label} (${person.code}).`,
      person.answer && `\n"${person.answer}"`,
      ...moved.map((m) => `\n${m.name} <${m.email}> moved up from the waiting list and was told (${m.code}).`),
      change === "canceled" &&
        !moved.length &&
        session.frozen &&
        "\nThe waiting list had stopped moving: the place is free for whoever walks in.",
      "",
      ...session.kinds.map(
        (k) => `${k.label}: ${k.taken} of ${k.total} taken${k.waiting ? `, ${k.waiting} waiting` : ""}.`,
      ),
      "",
      `Their private link, to change or cancel for them: ${link.link}`,
    ),
    person.email,
  );
}
