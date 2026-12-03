// The free times of a service, by the studio's rules: its opening hours, less
// its time off, lunch, the minimum notice and the quarters other appointments
// hold. A start is free when the service fits before the span closes and the
// service with its time kept free after it runs into no held quarter.
import type { Service, Studio } from "./studio.ts";
import {
  addDays,
  clock,
  hourMark,
  longDay,
  monthDay,
  quarterKey,
  rulerDay,
  shortMonthDay,
  shortWeekday,
  weekdayOf,
  zoned,
} from "./time.ts";
import type { SqlApi } from "./types.ts";

/** Today at the studio, the first quarter that can be booked, and the last day open for booking. */
export type Bounds = { today: string; earliest: { date: string; minutes: number }; last: string };

/** The quarters held, by key, with the appointment holding each. */
export type Taken = Map<string, string>;

export type QuarterKind = "free" | "taken" | "open" | "soon" | "closed";
export type Quarter = { kind: QuarterKind; time: string; value: string };
export type Hour = { label: string; closed: boolean; quarters: Quarter[] };
export type DayKind = "open" | "full" | "soon" | "off" | "closed" | "later";
export type Day = {
  date: string;
  /** "Tue 8". */
  label: string;
  /** "Tuesday, December 8". */
  long: string;
  kind: DayKind;
  note: string;
  hours: Hour[];
  free: number;
};

export type Placed =
  | { ok: true; keys: string[] }
  | { ok: false; why: "closed" | "soon" | "later" | "taken" | "overlap" };

export function bounds(now: Date, studio: Studio): Bounds {
  const { zone, notice, weeks } = studio.rules;
  const today = zoned(now, zone).date;
  let earliest = zoned(new Date(now.getTime() + notice * 3_600_000), zone);
  const minutes = Math.ceil(earliest.minutes / 15) * 15;
  earliest = minutes >= 24 * 60 ? { date: addDays(earliest.date, 1), minutes: 0 } : { ...earliest, minutes };
  return { today, earliest, last: addDays(today, weeks * 7 - 1) };
}

/** The quarters held from one day up to another, left out those of `except` (an appointment being moved). */
export async function readTaken(sql: SqlApi, from: string, until: string, except?: string): Promise<Taken> {
  const rows = await sql.all(
    "SELECT quarter, appointment FROM holds WHERE quarter >= ? AND quarter < ?",
    from,
    `${until}T99`,
  );
  const taken: Taken = new Map();
  for (const row of rows) if (row.appointment !== except) taken.set(String(row.quarter), String(row.appointment));
  return taken;
}

const offOn = (studio: Studio, date: string) => studio.off.find((o) => o.from <= date && date <= o.to);
const spansOn = (studio: Studio, date: string) =>
  offOn(studio, date) ? [] : (studio.hours.get(weekdayOf(date)) ?? []);
const before = (date: string, minutes: number, b: Bounds) =>
  date < b.earliest.date || (date === b.earliest.date && minutes < b.earliest.minutes);

/** Whether a service can start at a day and time, and the quarters it would hold. */
export function place(
  date: string,
  minutes: number,
  service: Service,
  studio: Studio,
  b: Bounds,
  taken: Taken,
): Placed {
  if (date > b.last) return { ok: false, why: "later" };
  const span = spansOn(studio, date).find((s) => s.opens <= minutes && minutes + service.minutes <= s.closes);
  if (!span || (minutes - span.opens) % studio.rules.step !== 0) return { ok: false, why: "closed" };
  if (before(date, minutes, b)) return { ok: false, why: "soon" };
  const keys: string[] = [];
  for (let m = minutes; m < Math.min(minutes + service.minutes + service.buffer, span.closes); m += 15)
    keys.push(quarterKey(date, m));
  if (taken.has(keys[0]!)) return { ok: false, why: "taken" };
  if (keys.some((k) => taken.has(k))) return { ok: false, why: "overlap" };
  return { ok: true, keys };
}

/** The hours along the top of the week: "8 am", 9, 10, 11, "12 pm", 1, 2… */
export const scaleHours = (scale: { from: number; to: number }) =>
  Array.from({ length: (scale.to - scale.from) / 60 }, (_, i) => hourMark(scale.from / 60 + i, i === 0));

/** The hours every day's ruler spans, from the earliest opening to the latest closing of the week. */
export function scaleOf(studio: Studio): { from: number; to: number } {
  const spans = [...studio.hours.values()].flat();
  if (!spans.length) return { from: 9 * 60, to: 17 * 60 };
  return {
    from: Math.floor(Math.min(...spans.map((s) => s.opens)) / 60) * 60,
    to: Math.ceil(Math.max(...spans.map((s) => s.closes)) / 60) * 60,
  };
}

/** The next day the studio opens after a day. */
function reopens(studio: Studio, date: string): string | undefined {
  for (let d = addDays(date, 1), i = 0; i < 120; d = addDays(d, 1), i++) if (spansOn(studio, d).length) return d;
  return undefined;
}

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);
const plural = (weekday: string) => `${weekday[0]!.toUpperCase()}${weekday.slice(1)}s`;

/** One day of a service's week, as its ruler draws it. */
export function planDay(date: string, service: Service, studio: Studio, b: Bounds, taken: Taken): Day {
  const day = { date, label: rulerDay(date), long: longDay(date), hours: [] as Hour[], free: 0 };
  const off = offOn(studio, date);
  if (off) {
    const back = reopens(studio, off.to);
    return { ...day, kind: "off", note: `${sentence(off.note)}${back ? ` Back ${monthDay(back)}.` : ""}` };
  }
  const spans = spansOn(studio, date);
  if (!spans.length) return { ...day, kind: "closed", note: `Closed on ${plural(weekdayOf(date))}.` };
  if (date > b.last) {
    const opens = addDays(date, -(studio.rules.weeks * 7 - 1));
    return { ...day, kind: "later", note: `Open for booking from ${monthDay(opens)}.` };
  }
  const scale = scaleOf(studio);
  let soon = 0;
  let open = 0;
  for (let h = scale.from; h < scale.to; h += 60) {
    const quarters: Quarter[] = [];
    for (let m = h; m < h + 60; m += 15) {
      const value = quarterKey(date, m);
      const inside = spans.some((s) => s.opens <= m && m < s.closes);
      let kind: QuarterKind = "closed";
      if (inside) {
        if (taken.has(value)) kind = "taken";
        else if (place(date, m, service, studio, b, taken).ok) kind = "free";
        else if (before(date, m, b)) kind = "soon";
        else kind = "open";
      }
      if (kind === "free") day.free++;
      if (kind === "soon") soon++;
      if (kind === "open" || kind === "free") open++;
      quarters.push({ kind, time: clock(m), value });
    }
    day.hours.push({ label: hourMark(h / 60, true), closed: quarters.every((q) => q.kind === "closed"), quarters });
  }
  if (day.free) return { ...day, kind: "open", note: "" };
  if (soon && !open)
    return {
      ...day,
      kind: "soon",
      note: `Too soon to book online. Call ${studio.first}: ${String(studio.info.phone ?? "")}.`,
    };
  return {
    ...day,
    kind: "full",
    note: open ? `No time left long enough for a ${service.name.toLowerCase()}.` : "Booked up.",
  };
}

/** The first free start from a day on, within the weeks open. */
export function nextFree(
  from: string,
  service: Service,
  studio: Studio,
  b: Bounds,
  taken: Taken,
): { date: string; minutes: number } | undefined {
  for (let date = from < b.today ? b.today : from; date <= b.last; date = addDays(date, 1))
    for (const span of spansOn(studio, date))
      for (let m = span.opens; m + service.minutes <= span.closes; m += studio.rules.step)
        if (place(date, m, service, studio, b, taken).ok) return { date, minutes: m };
  return undefined;
}

/** A free time as the pages say it. */
export function when(date: string, minutes: number, b?: Bounds) {
  const soon = b && date < addDays(b.today, 7);
  return {
    date,
    time: clock(minutes),
    value: quarterKey(date, minutes),
    /** "Tue 10:00" this week, "Tue Dec 15, 10:00" after. */
    label: soon
      ? `${shortWeekday(date)} ${clock(minutes)}`
      : `${shortWeekday(date)} ${shortMonthDay(date)}, ${clock(minutes)}`,
    /** "Tuesday, December 8 at 10:00". */
    long: `${longDay(date)} at ${clock(minutes)}`,
  };
}

/** "Dec 8 – 14", "Dec 29 – Jan 4". */
export function weekLabel(from: string): string {
  const to = addDays(from, 6);
  const [a, b] = [shortMonthDay(from), shortMonthDay(to)];
  return a.split(" ")[0] === b.split(" ")[0] ? `${a} – ${b.split(" ")[1]}` : `${a} – ${b}`;
}
