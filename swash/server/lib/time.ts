// Dates and times at the beach, whatever the server's own time zone: a day is
// written 2026-12-05, a time 08:30, both as the beach's clock reads them.

type Parts = { date: string; weekday: string; minutes: number };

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
      weekday: "long",
      hourCycle: "h23",
    });
    formats.set(timeZone, found);
  }
  return found;
};

/** The beach's date, weekday and minutes since midnight at an instant. */
export function zoned(instant: Date, timeZone: string): Parts {
  const p = Object.fromEntries(
    format(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    weekday: String(p.weekday).toLowerCase(),
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** How far the beach's clock is ahead of UTC at an instant, in milliseconds. */
function offset(instant: Date, timeZone: string): number {
  const { date, minutes } = zoned(instant, timeZone);
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const local = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  return local - Math.floor(instant.getTime() / 60_000) * 60_000;
}

/** The instant a day and time at the beach is. */
export function instantAt(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [h, min] = time.split(":").map(Number) as [number, number];
  const asUtc = Date.UTC(y, m - 1, d, h, min);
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

/** The weekday of a day: "saturday". */
export function weekdayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d))
    .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
    .toLowerCase();
}

/** A day as people read it: "Sat, Dec 5", or "Saturday, December 5". */
export function dayLabel(date: string, long = false): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: long ? "long" : "short",
    month: long ? "long" : "short",
    day: "numeric",
  });
}

/** A time as people read it: "8:30 am". */
export function timeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** A record's date field, whether read as text or as a date. */
export function dayOf(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}
