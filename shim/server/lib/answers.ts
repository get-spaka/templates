// What the actions answer, shared: the fields a visitor sent, the sentence for
// a time that cannot be booked, the day's ruler again for a time taken
// meanwhile, and what the pages and e-mails say of an appointment.
import { cutoffOf, cutoffWords } from "./appointments.ts";
import type { About } from "./mail.ts";
import type { Service, Studio } from "./studio.ts";
import { clock, longDay, zoned } from "./time.ts";
import type { Fields } from "./types.ts";
import { type Bounds, nextFree, planDay, scaleOf, type Taken, when } from "./week.ts";

/** One value of a field sent, trimmed. */
export const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export type Sent = { name: string; email: string; phone: string; note: string };

export const fieldsOf = (fields: Fields): Sent => ({
  name: one(fields.name).slice(0, 200),
  email: one(fields.email).slice(0, 200),
  phone: one(fields.phone).slice(0, 60),
  note: one(fields.note).slice(0, 2000),
});

const weekday = (date: string) => longDay(date).split(",")[0]!;

/** Why a time cannot be booked, in a sentence. */
export function timeProblem(
  why: "closed" | "soon" | "later",
  start: { date: string; minutes: number },
  studio: Studio,
): string {
  const at = `${longDay(start.date)} at ${clock(start.minutes)}`;
  if (why === "soon")
    return `${at} is too soon to book online. Call ${studio.first} at ${String(studio.info.phone ?? "")}.`;
  if (why === "later") return `${longDay(start.date)} isn't open for booking yet. Choose a time on the rulers.`;
  return `${at} isn't a time ${studio.first} takes this booking. Choose one on the rulers.`;
}

/** A time taken meanwhile, or running into another: that day's ruler again, the visitor's fields kept. */
export function conflict(o: {
  why: "taken" | "overlap";
  start: { date: string; minutes: number };
  service: Service;
  studio: Studio;
  b: Bounds;
  taken: Taken;
  sent?: Sent;
  action: "book" | "move";
  token?: string;
}) {
  const day = planDay(o.start.date, o.service, o.studio, o.b, o.taken);
  const at = clock(o.start.minutes);
  const next = day.free ? undefined : nextFree(o.start.date, o.service, o.studio, o.b, o.taken);
  const scale = scaleOf(o.studio);
  return {
    taken: true,
    message:
      o.why === "taken"
        ? `Someone took ${at} a moment ago.`
        : `A ${o.service.name.toLowerCase()} at ${at} would run into the next appointment.`,
    lead: day.free
      ? `These times are still free on ${weekday(o.start.date)}:`
      : `Nothing else is free on ${weekday(o.start.date)} for a ${o.service.name.toLowerCase()}.`,
    day,
    next: next ? { ...when(next.date, next.minutes, o.b), week: next.date } : null,
    scale: {
      quarters: (scale.to - scale.from) / 15,
      hours: Array.from({ length: (scale.to - scale.from) / 60 }, (_, i) => String(scale.from / 60 + i)),
    },
    zone: o.studio.rules.zoneName,
    service: { id: o.service.id, name: o.service.name },
    fields: o.sent ?? { name: "", email: "", phone: "", note: "" },
    action: o.action,
    token: o.token ?? "",
  };
}

/** What the page and the e-mails say of one appointment. */
export function answerOf(o: {
  studio: Studio;
  service: Service;
  start: string;
  token: string;
  origin: string;
  name: string;
  email: string;
  phone?: string;
  note?: string;
}) {
  const [date, time] = o.start.split("T") as [string, string];
  const minutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const path = `/appointment?t=${o.token}`;
  const calendar = `/_server/calendar/${o.token}.ics`;
  const cutoff = cutoffOf(o.start, o.studio);
  const today = zoned(new Date(), o.studio.rules.zone).date;
  const cutoffText = cutoff ? cutoffWords(cutoff, o.studio, today) : "";
  const whenText = `${longDay(date)} at ${clock(minutes)}`;
  const mail: About = {
    name: o.name,
    email: o.email,
    phone: o.phone,
    note: o.note,
    service: o.service,
    when: whenText,
    link: `${o.origin}${path}`,
    calendar: `${o.origin}${calendar}`,
    cutoff: cutoffText,
  };
  const page = {
    name: o.name.split(/\s+/)[0] ?? o.name,
    service: { id: o.service.id, name: o.service.name, length: o.service.length, price: o.service.price },
    bring: o.service.bring,
    when: whenText,
    day: longDay(date),
    time: clock(minutes),
    studio: String(o.studio.info.name ?? ""),
    address: o.studio.address,
    phone: String(o.studio.info.phone ?? ""),
    person: o.studio.first,
    link: `${o.origin}${path}`,
    path,
    calendar,
    cutoff: cutoffText,
    policy: o.studio.rules.policy,
  };
  return { mail, page };
}
