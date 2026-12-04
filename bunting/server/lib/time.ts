// Dates and times at the party's place, whatever the server's own zone: a day
// is written 2027-05-22, a time 14:00, both as the street's clock reads them.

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

/** A zone the server knows, else UTC: a mistyped zone never stops the pages. */
export function knownZone(zone: unknown): string {
  const name = typeof zone === "string" ? zone.trim() : "";
  if (!name) return "UTC";
  try {
    format(name);
    return name;
  } catch {
    return "UTC";
  }
}

/** The place's date and minutes since midnight at an instant. */
export function zoned(instant: Date, timeZone: string): { date: string; minutes: number } {
  const p = Object.fromEntries(
    format(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** How far the place's clock is ahead of UTC at an instant, in milliseconds. */
function offset(instant: Date, timeZone: string): number {
  const { date, minutes } = zoned(instant, timeZone);
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const local = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  return local - Math.floor(instant.getTime() / 60_000) * 60_000;
}

/** The instant a day and time at the place is. */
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

const utc = (date: string) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

/** Parts of a day as people read them: Saturday, December, Dec, 12, 2026. */
export function dayParts(date: string) {
  const at = utc(date);
  const part = (options: Intl.DateTimeFormatOptions) => at.toLocaleDateString("en-US", { timeZone: "UTC", ...options });
  return {
    weekday: part({ weekday: "long" }),
    wkd: part({ weekday: "short" }),
    month: part({ month: "long" }),
    mon: part({ month: "short" }),
    day: String(at.getUTCDate()),
    year: String(at.getUTCFullYear()),
  };
}

/** A day as people read it: "Saturday, December 12", or "Sat, Dec 12". */
export function dayLabel(date: string, long = true): string {
  const p = dayParts(date);
  return long ? `${p.weekday}, ${p.month} ${p.day}` : `${p.wkd}, ${p.mon} ${p.day}`;
}

/** A time as people read it: "10 am", "6:30 pm", "noon". */
export function timeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  if (h === 12 && !m) return "noon";
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** A time field read as 10:00, or undefined: "10:00", "9:30" and "10" read; anything else does not. */
export function readTime(value: unknown): string | undefined {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(String(value ?? "").trim());
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return undefined;
  return `${m[1]!.padStart(2, "0")}:${m[2] ?? "00"}`;
}

/** A record's date field, whether read as text or as a date. */
export function dayOf(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}

/** Hours as people read them: "2 – 6 pm", "10 am – 2 pm", the first "pm" left out when both share it. */
export function hoursLabel(starts: string, ends: string): string {
  const from = timeLabel(starts);
  const to = timeLabel(ends);
  const half = (t: string) => (/ (am|pm)$/.exec(t) ?? [])[1];
  const shared = half(from) && half(from) === half(to);
  return `${shared ? from.replace(/ (am|pm)$/, "") : from} – ${to}`;
}
