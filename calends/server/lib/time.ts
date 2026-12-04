// Dates and times at the club's place, whatever the server's own zone. A
// poll's date is written as its record writes it, "2027-01-14 19:00": a day
// and a time on the club's clock.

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
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) };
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
  at = asUtc - offset(new Date(at), timeZone);
  return new Date(at);
}

const utc = (date: string) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

/** Parts of a day as people read them. */
export function dayParts(date: string) {
  const at = utc(date);
  const part = (options: Intl.DateTimeFormatOptions) => at.toLocaleDateString("en-US", { timeZone: "UTC", ...options });
  return {
    weekday: part({ weekday: "long" }),
    wkd: part({ weekday: "short" }),
    month: part({ month: "long" }),
    mon: part({ month: "short" }),
    day: at.getUTCDate(),
    year: at.getUTCFullYear(),
    /** Monday 0 … Sunday 6. */
    column: (at.getUTCDay() + 6) % 7,
  };
}

/** A time as people read it: "7 pm", "4:30 pm", "noon". */
export function timeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  if (h === 12 && !m) return "noon";
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** 1st, 2nd, 3rd, 4th… 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** A record's date field, whether read as text or as a date. */
export function dayOf(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}

/** A poll's date as its record writes it, read: "2027-01-14 19:00" (or "2027-01-14T19:00"). */
export function readOption(value: unknown): { date: string; time: string } | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(value ?? "").trim());
  if (!m) return undefined;
  return { date: m[1]!, time: m[2] ? `${m[2].padStart(2, "0")}:${m[3]}` : "19:00" };
}

/** The days of a month, as a calendar draws them: Monday first. */
export function monthDays(year: number, month: number): string[] {
  const days: string[] = [];
  for (let d = 1; d <= 31; d++) {
    const at = new Date(Date.UTC(year, month - 1, d));
    if (at.getUTCMonth() !== month - 1) break;
    days.push(at.toISOString().slice(0, 10));
  }
  return days;
}
