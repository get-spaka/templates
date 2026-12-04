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
  readKey,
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

/** The hours every day spans, from the earliest opening to the latest closing of the week. */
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

/** One day of a service, quarter by quarter: free, taken, too soon, open but too short, or closed. */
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

/** A free start on a day, and where it falls on the day's ruler, in percent. */
export type Time = { time: string; value: string; at: number };
export type RulerSpan = { kind: "taken" | "gap" | "soon"; left: number; width: number };
export type Mark = { label: string; at: number; align: "start" | "center" | "end" };
/** The ruler of a day, from its opening to its closing: the spans not free, and the hours marked under it. */
export type Ruler = { from: number; to: number; spans: RulerSpan[]; marks: Mark[] };
export type Drawn = Day & {
  /** "Wed, Dec 9". */
  short: string;
  /** "Wednesday". */
  weekday: string;
  ruler: Ruler | null;
  times: Time[];
};

const percent = (n: number) => Math.round(n * 100) / 100;
const minutesIn = (key: string) => readKey(key)?.minutes ?? 0;

/** Where a time falls on a ruler, in percent. */
export const rulerAt = (ruler: Ruler, minutes: number) =>
  percent(((minutes - ruler.from) / (ruler.to - ruler.from)) * 100);

/** One day as the booking panel draws it: its free times, and its ruler from opening to closing. */
export function drawDay(day: Day): Drawn {
  const quarters = day.hours.flatMap((h) => h.quarters);
  const first = quarters.findIndex((q) => q.kind !== "closed");
  const last = quarters.findLastIndex((q) => q.kind !== "closed");
  const weekday = longDay(day.date).split(",")[0]!;
  const short = `${shortWeekday(day.date)}, ${shortMonthDay(day.date)}`;
  if (first < 0) return { ...day, short, weekday, ruler: null, times: [] };
  const from = minutesIn(quarters[first]!.value);
  const to = minutesIn(quarters[last]!.value) + 15;
  const ruler: Ruler = { from, to, spans: [], marks: [] };
  const kindOf = (kind: QuarterKind): RulerSpan["kind"] | undefined =>
    kind === "taken" ? "taken" : kind === "closed" ? "gap" : kind === "soon" ? "soon" : undefined;
  for (let i = first; i <= last; i++) {
    const kind = kindOf(quarters[i]!.kind);
    if (!kind) continue;
    const start = minutesIn(quarters[i]!.value);
    const span = ruler.spans.at(-1);
    const end = span ? span.left + span.width : -1;
    if (span && span.kind === kind && Math.abs(end - rulerAt(ruler, start)) < 0.01)
      span.width = percent(rulerAt(ruler, start + 15) - span.left);
    else
      ruler.spans.push({
        kind,
        left: rulerAt(ruler, start),
        width: rulerAt(ruler, start + 15) - rulerAt(ruler, start),
      });
  }
  // The hours under it: the opening, every so many hours, and the closing.
  const step = to - from >= 7 * 60 ? 3 : to - from >= 4 * 60 ? 2 : 1;
  const lastHour = Math.floor(to / 60);
  const hours: number[] = [];
  for (let h = Math.ceil(from / 60); h <= lastHour; h += step) hours.push(h);
  if (hours.at(-1) !== lastHour) {
    if ((lastHour - hours.at(-1)!) * 2 < step) hours.pop();
    hours.push(lastHour);
  }
  ruler.marks = hours.map((h, i) => {
    const at = rulerAt(ruler, h * 60);
    return {
      label: hourMark(h, i === 0 || i === hours.length - 1),
      at,
      align: at <= 0 ? "start" : at >= 100 ? "end" : "center",
    };
  });
  const times = quarters
    .filter((q) => q.kind === "free")
    .map((q) => ({ time: q.time, value: q.value, at: rulerAt(ruler, minutesIn(q.value)) }));
  return { ...day, short, weekday, ruler, times };
}

export type Cell =
  | { pad: true }
  | {
      pad: false;
      date: string;
      /** The day of the month: 9. */
      n: number;
      /** "free" when a time is free; otherwise why not: "full", "soon", "off", "closed", "later", or "past". */
      kind: "free" | Exclude<DayKind, "open"> | "past";
      free: number;
      today: boolean;
      /** "Wednesday, December 9". */
      long: string;
      /** "Wed". */
      wd: string;
    };

const MONTH = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
const MONTH_NAME = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" });

/** The month a day or "2026-12" is in, as "2026-12"; the months before and after. */
const monthAfter = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** A month of a service as the booking panel's calendar draws it, Monday first. */
export function monthOf(month: string, service: Service, studio: Studio, b: Bounds, taken: Taken) {
  const first = `${month}-01`;
  const next = monthAfter(month, 1);
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: Cell[] = Array.from({ length: lead }, () => ({ pad: true as const }));
  let freeDays = 0;
  for (let date = first; date < `${next}-01`; date = addDays(date, 1)) {
    const base = {
      pad: false as const,
      date,
      n: Number(date.slice(8)),
      today: date === b.today,
      long: longDay(date),
      wd: shortWeekday(date),
    };
    if (date < b.today) {
      cells.push({ ...base, kind: "past", free: 0 });
      continue;
    }
    const day = planDay(date, service, studio, b, taken);
    if (day.free) freeDays++;
    cells.push({ ...base, kind: day.kind === "open" ? "free" : day.kind, free: day.free });
  }
  const last = `${next}-01`;
  const notes = studio.off
    .filter((o) => o.from < last && o.to >= first && o.to >= b.today)
    .map((o) => {
      const note = o.note.replace(/\.$/, "");
      return `${shortMonthDay(o.from)} – ${shortMonthDay(o.to)}: ${note.charAt(0).toLowerCase()}${note.slice(1)}`;
    });
  return {
    id: month,
    label: MONTH.format(new Date(`${first}T00:00:00Z`)),
    name: MONTH_NAME.format(new Date(`${first}T00:00:00Z`)),
    prev: month > b.today.slice(0, 7) ? monthAfter(month, -1) : null,
    next: next <= b.last.slice(0, 7) ? next : null,
    cells,
    free: freeDays,
    notes,
  };
}
