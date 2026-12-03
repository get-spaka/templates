// Days and times at the studio, whatever the server's own time zone: a day is
// written 2026-12-08, a time 10:15, a quarter hour "2026-12-08T10:15", all as
// the studio's clock reads them.

const formats = new Map<string, Intl.DateTimeFormat>();
const format = (timeZone: string) => {
  let found = formats.get(timeZone);
  if (!found) {
    found = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formats.set(timeZone, found);
  }
  return found;
};

/** Whether a time zone is one Intl knows: "America/Denver". */
export function knownZone(timeZone: string): boolean {
  try {
    format(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** The studio's day and minutes since midnight at an instant. */
export function zoned(instant: Date, timeZone: string): { date: string; minutes: number } {
  const p = Object.fromEntries(
    format(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** How far the studio's clock is ahead of UTC at an instant, in milliseconds. */
function offset(instant: Date, timeZone: string): number {
  const { date, minutes } = zoned(instant, timeZone);
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const local = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  return local - Math.floor(instant.getTime() / 60_000) * 60_000;
}

/** The instant a day and a time at the studio is. */
export function instantAt(date: string, minutes: number, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const asUtc = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  let at = asUtc - offset(new Date(asUtc), timeZone);
  const again = asUtc - offset(new Date(at), timeZone);
  if (again !== at) at = again;
  return new Date(at);
}

/** A day so many days after another. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** How many days from one day to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/** The weekday of a day: "tuesday". */
export function weekdayOf(date: string): string {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!;
}

/** Minutes since midnight from "09:30"; undefined when it is not a time. */
export function minutesOf(time: unknown): number | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time ?? "").trim());
  if (!m) return undefined;
  const minutes = Number(m[1]) * 60 + Number(m[2]);
  return minutes <= 24 * 60 ? minutes : undefined;
}

/** "09:30", as a value. */
export const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "9:30 am", "2:15 pm": a time as people read it in the US, on the rulers, in the answers and the e-mails. */
export const clock = (minutes: number) => {
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** An hour on a scale: "8 am" when it is marked (the first, and noon as "12 pm"), the others bare ("9", "1"). */
export const hourMark = (hour: number, marked: boolean) => {
  const h = hour % 24;
  return marked || h === 12 ? `${h % 12 || 12} ${h < 12 ? "am" : "pm"}` : String(h % 12 || 12);
};

/** A quarter's key: "2026-12-08T09:30". */
export const quarterKey = (date: string, minutes: number) => `${date}T${hhmm(minutes)}`;

/** A key read back: its day and minutes; undefined when it is not one. */
export function readKey(key: unknown): { date: string; minutes: number } | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(String(key ?? "").trim());
  if (!m || Number.isNaN(Date.parse(`${m[1]}T00:00:00Z`))) return undefined;
  const minutes = minutesOf(m[2]);
  return minutes === undefined ? undefined : { date: m[1]!, minutes };
}

const dayFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
const LONG = dayFormat({ weekday: "long", month: "long", day: "numeric" });
const MONTH_DAY = dayFormat({ month: "long", day: "numeric" });
const SHORT_MONTH_DAY = dayFormat({ month: "short", day: "numeric" });
const WEEKDAY_SHORT = dayFormat({ weekday: "short" });
const DAY = dayFormat({ day: "numeric" });

const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** "Tuesday, December 8". */
export const longDay = (date: string) => LONG.format(utc(date));
/** "December 8". */
export const monthDay = (date: string) => MONTH_DAY.format(utc(date));
/** "Dec 8". */
export const shortMonthDay = (date: string) => SHORT_MONTH_DAY.format(utc(date));
/** "Tue 8", the ruler's label. */
export const rulerDay = (date: string) => `${WEEKDAY_SHORT.format(utc(date))} ${DAY.format(utc(date))}`;
/** "Tue". */
export const shortWeekday = (date: string) => WEEKDAY_SHORT.format(utc(date));

/** A day as a record's date field gives it, whether text or a date. */
export function dayOf(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}
