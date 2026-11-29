// The timetable: the week's sessions of the Timetable datasource, laid out over
// the days ahead, with the places the Bookings have taken, counted in SQL in
// the seats table (server/migrations/0001-seats.sql).

import { addDays, dayLabel, dayOf, instantAt, timeLabel, weekdayOf, zoned } from "./time.ts";
import type { DataApi, SqlApi } from "./types.ts";

export type Spot = {
  school: string;
  beach: string;
  town?: string;
  latitude: number;
  longitude: number;
  facing: number;
  timezone: string;
  units?: "imperial" | "metric";
  first_lesson_max?: number;
  shelter?: string;
  address?: string;
};

export type Session = {
  id: string;
  lesson: string;
  day: string;
  time: string;
  minutes: number;
  places: number;
  coach?: string;
  from?: string;
  until?: string;
};

export type Lesson = { id: string; title: string; level?: string; price?: string; url: string };

/** A session on one day, with its places left. */
export type Slot = {
  key: string;
  session: string;
  date: string;
  day: string;
  time: string;
  time_label: string;
  minutes: number;
  lesson: string;
  title: string;
  url: string;
  coach: string;
  places: number;
  left: number;
  full: boolean;
  few: boolean;
};

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday"];

export async function spotOf(data: DataApi): Promise<Spot | undefined> {
  const [spot] = await data.list("spot");
  return spot as Spot | undefined;
}

export async function sessionsOf(data: DataApi): Promise<Session[]> {
  return (await data.list("sessions"))
    .map((r) => ({
      id: String(r.id),
      lesson: String(r.lesson ?? ""),
      day: String(r.day ?? ""),
      time: /^\d{1,2}:\d{2}$/.test(String(r.time ?? "")) ? String(r.time).padStart(5, "0") : "",
      minutes: Number(r.minutes) || 120,
      places: Math.max(0, Number(r.places) || 0),
      coach: r.coach ? String(r.coach) : undefined,
      from: dayOf(r.from),
      until: dayOf(r.until),
    }))
    .filter((s) => s.time && s.places > 0)
    .sort((a, b) => a.time.localeCompare(b.time));
}

export async function lessonsOf(data: DataApi): Promise<Map<string, Lesson>> {
  return new Map(
    (await data.list("lessons")).map((r) => [
      String(r.id),
      {
        id: String(r.id),
        title: String(r.title ?? r.id),
        level: r.level ? String(r.level) : undefined,
        price: r.price ? String(r.price) : undefined,
        url: `/lessons/${r.id}`,
      },
    ]),
  );
}

/** Whether a session runs on a day. */
export function runsOn(session: Session, date: string): boolean {
  if (session.from && date < session.from) return false;
  if (session.until && date > session.until) return false;
  const weekday = weekdayOf(date);
  if (session.day === "weekdays") return WEEKDAYS.includes(weekday);
  if (session.day === "weekends") return !WEEKDAYS.includes(weekday);
  return session.day === weekday;
}

/** A slot's key, as forms send it and calendars name it: 2026-12-05_sat-0830-first-waves. */
export const slotKey = (date: string, session: string) => `${date}_${session}`;

export function readKey(key: string): { date: string; session: string } | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})_([a-z0-9][\w-]*)$/i.exec(key.trim());
  return m ? { date: m[1]!, session: m[2]! } : undefined;
}

/**
 * The slots of the days ahead, today's that have not started yet included,
 * each with the places Bookings have taken.
 */
export async function slotsAhead(
  { data, sql }: { data: DataApi; sql: SqlApi },
  days: number,
  now = new Date(),
): Promise<{ spot?: Spot; slots: Slot[] }> {
  const spot = await spotOf(data);
  const timeZone = spot?.timezone || "UTC";
  const [sessions, lessons] = await Promise.all([sessionsOf(data), lessonsOf(data)]);
  const today = zoned(now, timeZone);
  const last = addDays(today.date, days - 1);
  const taken = new Map<string, number>();
  for (const row of await sql.all(
    "SELECT day, session, taken FROM seats WHERE day >= ? AND day <= ?",
    today.date,
    last,
  ))
    taken.set(slotKey(String(row.day), String(row.session)), Number(row.taken) || 0);
  const slots: Slot[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today.date, i);
    for (const session of sessions) {
      if (!runsOn(session, date)) continue;
      if (instantAt(date, session.time, timeZone) <= now) continue;
      const key = slotKey(date, session.id);
      const lesson = lessons.get(session.lesson);
      const left = Math.max(0, session.places - (taken.get(key) ?? 0));
      slots.push({
        key,
        session: session.id,
        date,
        day: dayLabel(date),
        time: session.time,
        time_label: timeLabel(session.time),
        minutes: session.minutes,
        lesson: session.lesson,
        title: lesson?.title ?? session.lesson,
        url: lesson?.url ?? "/lessons",
        coach: session.coach ?? "",
        places: session.places,
        left,
        full: left === 0,
        few: left > 0 && left <= 3,
      });
    }
  }
  return { spot, slots };
}
