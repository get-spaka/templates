// When a stand is open, worked out from its days, hours and season at a
// moment, in the directory's time zone: open now and until when, when it
// opens next, closed for the season and back in which month, open this
// weekend, and its week and season for its page. "dawn" and "dusk" are the
// sun's at the stand (or at the directory's center), computed for the day.
//
// The pages write the words around these ("Open now until {{ status.until }}");
// the names of days and months below are the site's language: translate them
// with the pages.

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Minutes after midnight, or the sun's. */
export type Time = number | "dawn" | "dusk";

export type Hours = {
  /** 0 is Sunday. */
  days: number[];
  opens: Time;
  closes: Time;
  /** The season's first and last months, 1 to 12; none when open all year. */
  from?: number;
  to?: number;
  latitude: number;
  longitude: number;
};

/** A day and a minute, as the clock reads in the directory's zone. */
export type Local = { year: number; month: number; day: number; weekday: number; minutes: number };

export type Status = {
  /**
   * open: open now, until `until`; daily: open every day from dawn to dusk,
   * all year; opens: opens on `day` (today or a weekday) at `at`; later:
   * opens on `date`; season: closed for the season, back in `month`; none:
   * no days or hours given.
   */
  kind: "open" | "daily" | "opens" | "later" | "season" | "none";
  open: boolean;
  until?: string;
  day?: string;
  at?: string;
  date?: string;
  month?: string;
};

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTH_KEYS = MONTH_NAMES.map((m) => m.slice(0, 3).toLowerCase());
// English names, then the site's own if they were translated.
const dayKeyOf = (name: string) => {
  const key = name.trim().slice(0, 3).toLowerCase();
  const english = DAY_KEYS.indexOf(key);
  return english >= 0 ? english : DAY_NAMES.findIndex((d) => d.toLowerCase() === name.trim().toLowerCase());
};

export function readTime(value: unknown): Time | undefined {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  if (!text) return undefined;
  if (/^(dawn|sunrise)$/.test(text)) return "dawn";
  if (/^(dusk|sunset)$/.test(text)) return "dusk";
  if (text === "noon") return 720;
  if (text === "midnight") return 1440;
  const m = /^(\d{1,2})(?:\s*[:h.]\s*(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/.exec(text);
  if (!m) return undefined;
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? 0);
  const half = m[3]?.[0];
  if (half === "p" && hour < 12) hour += 12;
  if (half === "a" && hour === 12) hour = 0;
  if (hour > 24 || minute > 59) return undefined;
  return hour * 60 + minute;
}

export function readMonth(value: unknown): number | undefined {
  if (typeof value === "number" && value >= 1 && value <= 12) return Math.round(value);
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  if (/^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 12) return Number(text);
  const english = MONTH_KEYS.indexOf(text.slice(0, 3));
  if (english >= 0) return english + 1;
  const own = MONTH_NAMES.findIndex((m) => m.toLowerCase() === text);
  return own >= 0 ? own + 1 : undefined;
}

const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === "string" && value ? value.split(",") : [];

/** A record's days, hours and season, or nothing when it gives no days or hours. */
export function readHours(
  record: Record<string, unknown>,
  center: { latitude: number; longitude: number },
): Hours | undefined {
  const days = [...new Set(list(record.days).map(dayKeyOf))].filter((d) => d >= 0).sort();
  const opens = readTime(record.opens);
  const closes = readTime(record.closes);
  if (!days.length || opens === undefined || closes === undefined) return undefined;
  const from = readMonth(record.season_from);
  const to = readMonth(record.season_to);
  const allYear = record.year_round === true || from === undefined || to === undefined;
  const latitude = Number(record.latitude);
  const longitude = Number(record.longitude);
  return {
    days,
    opens,
    closes,
    ...(allYear ? {} : { from, to }),
    latitude: Number.isFinite(latitude) && record.latitude !== "" ? latitude : center.latitude,
    longitude: Number.isFinite(longitude) && record.longitude !== "" ? longitude : center.longitude,
  };
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** The clock in a zone at a moment; a zone Intl does not know reads as UTC. */
export function localAt(at: Date, zone: string): Local {
  let format = formats.get(zone);
  if (!format) {
    const options: Intl.DateTimeFormatOptions = {
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      weekday: "short",
    };
    try {
      format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone });
    } catch {
      format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
    }
    formats.set(zone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: DAY_KEYS.indexOf(String(parts.weekday).slice(0, 3).toLowerCase()),
    minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
  };
}

/** The date `n` days after a local date, with its weekday. */
function addDays(date: Local, n: number): Local {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + n));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    minutes: 0,
  };
}

/** The zone's offset from UTC on a date, in minutes (-240 for New York in summer). */
function offsetOn(date: Local, zone: string): number {
  const noon = Date.UTC(date.year, date.month - 1, date.day, 12);
  const local = localAt(new Date(noon), zone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, Math.floor(local.minutes / 60), local.minutes % 60);
  return Math.round((asUtc - noon) / 60_000);
}

/** Sunrise and sunset on a date at a place, in minutes of the zone's clock (NOAA's approximation, to a few minutes). */
export function sunOn(date: Local, latitude: number, longitude: number, zone: string): { rise: number; set: number } {
  const rad = Math.PI / 180;
  const dayOfYear = Math.round(
    (Date.UTC(date.year, date.month - 1, date.day) - Date.UTC(date.year, 0, 1)) / 86_400_000,
  );
  const g = ((2 * Math.PI) / 365) * dayOfYear;
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  const declination =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const cosAngle =
    Math.cos(90.833 * rad) / (Math.cos(latitude * rad) * Math.cos(declination)) -
    Math.tan(latitude * rad) * Math.tan(declination);
  const offset = offsetOn(date, zone);
  if (cosAngle >= 1) return { rise: 720, set: 720 };
  if (cosAngle <= -1) return { rise: 0, set: 1440 };
  const angle = Math.acos(cosAngle) / rad;
  return {
    rise: Math.round(720 - 4 * (longitude + angle) - equation + offset),
    set: Math.round(720 - 4 * (longitude - angle) - equation + offset),
  };
}

export function inSeason(hours: Hours, month: number): boolean {
  const { from, to } = hours;
  if (from === undefined || to === undefined) return true;
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
}

/** When it is open on a date, in minutes of the clock, or nothing. */
function openOn(hours: Hours, date: Local, zone: string): [number, number] | undefined {
  if (!hours.days.includes(date.weekday) || !inSeason(hours, date.month)) return undefined;
  const sun =
    typeof hours.opens === "string" || typeof hours.closes === "string"
      ? sunOn(date, hours.latitude, hours.longitude, zone)
      : undefined;
  const at = (time: Time) => (time === "dawn" ? sun!.rise : time === "dusk" ? sun!.set : time);
  const opens = at(hours.opens);
  const closes = at(hours.closes);
  return closes > opens ? [opens, closes] : undefined;
}

/** A time as a sign says it: "9 am", "5:30 pm", "noon", "dawn". Outside the United States, a 24-hour clock ("17:30") reads better. */
export function clock(time: Time | number): string {
  if (time === "dawn" || time === "dusk") return time;
  if (time === 720) return "noon";
  if (time === 1440 || time === 0) return "midnight";
  const hour = Math.floor(time / 60) % 24;
  const minute = time % 60;
  const twelve = ((hour + 11) % 12) + 1;
  const half = hour < 12 ? "am" : "pm";
  return minute ? `${twelve}:${String(minute).padStart(2, "0")} ${half}` : `${twelve} ${half}`;
}

/** Where a stand stands now. */
export function statusAt(hours: Hours | undefined, now: Local, zone: string): Status {
  if (!hours) return { kind: "none", open: false };
  const today = openOn(hours, now, zone);
  const isOpen = !!today && now.minutes >= today[0] && now.minutes < today[1];
  const daily =
    hours.days.length === 7 && hours.opens === "dawn" && hours.closes === "dusk" && hours.from === undefined;
  if (daily) return { kind: "daily", open: isOpen };
  if (isOpen) return { kind: "open", open: true, until: clock(hours.closes === "dusk" ? "dusk" : today[1]) };
  for (let n = 0; n <= 400; n++) {
    const date = addDays(now, n);
    const opening = n === 0 ? today : openOn(hours, date, zone);
    if (!opening || (n === 0 && opening[0] <= now.minutes)) continue;
    const at = clock(hours.opens === "dawn" ? "dawn" : opening[0]);
    if (n === 0) return { kind: "opens", open: false, day: "today", at };
    if (n <= 6) return { kind: "opens", open: false, day: DAY_NAMES[date.weekday], at };
    if (!inSeason(hours, now.month)) return { kind: "season", open: false, month: MONTH_NAMES[date.month - 1] };
    return { kind: "later", open: false, date: `${MONTH_NAMES[date.month - 1]} ${date.day}`, at };
  }
  return { kind: "none", open: false };
}

/** Whether it opens on the coming weekend (this one, from Saturday morning to Sunday night). */
export function openThisWeekend(hours: Hours | undefined, now: Local, zone: string): boolean {
  if (!hours) return false;
  const ahead = now.weekday === 6 ? [0, 1] : now.weekday === 0 ? [0] : [6 - now.weekday, 7 - now.weekday];
  return ahead.some((n) => {
    const opening = openOn(hours, addDays(now, n), zone);
    return !!opening && (n > 0 || opening[1] > now.minutes);
  });
}

/** Its week, Monday first, each day with its hours or none, today marked. */
export function weekOf(hours: Hours | undefined, now: Local) {
  return [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
    const open = !!hours?.days.includes(weekday);
    return {
      day: DAY_NAMES[weekday],
      short: DAY_NAMES[weekday].slice(0, 3),
      open,
      opens: open && hours ? clock(hours.opens) : "",
      closes: open && hours ? clock(hours.closes) : "",
      today: weekday === now.weekday,
    };
  });
}

/** Its season, the twelve months, each in or out, this month marked. */
export function seasonOf(hours: Hours | undefined, now: Local) {
  return MONTH_NAMES.map((name, i) => ({
    month: name,
    short: name.slice(0, 1),
    on: hours ? inSeason(hours, i + 1) : false,
    now: i + 1 === now.month,
  }));
}
