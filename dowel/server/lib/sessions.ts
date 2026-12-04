// The sessions as the pages and actions see them at an instant: each kind of
// place with its total (from the Kinds datasource), the places taken and the
// people waiting (from SQL, server/migrations/), and where the session stands:
// open, its waiting list frozen once the day before's hour has passed (18:00
// by default, the event's `list_closes`), under way, or over.

import type { Stack } from "./people.ts";
import { addDays, dayLabel, dayOf, dayParts, instantAt, knownZone, readTime, timeLabel, zoned } from "./time.ts";
import type { DataApi, SqlApi } from "./types.ts";

export type Event = {
  name: string;
  host: string;
  room: string;
  address: string;
  directions: string;
  organizer: string;
  email: string;
  phone: string;
  code_prefix: string;
  timezone: string;
  list_closes: string;
  leave_at_home: string[];
};

export type Kind = { id: string; label: string; places: number; question: string; example: string; note: string };

export type Session = {
  id: string;
  title: string;
  theme: string;
  date: string;
  starts: string;
  ends: string;
  closed: boolean;
  kinds: string[];
};

export type KindState = Kind & {
  total: number;
  taken: number;
  left: number;
  waiting: number;
  full: boolean;
  last: boolean;
  /** Where it stands for someone registering now: open, last (one place), full (the waiting list), closed. */
  state: "open" | "last" | "full" | "closed";
  /** After the session, how many of this kind the organizer marked as came. */
  came?: number;
  /** The people registered, as initials and first names (server/lib/people.ts). */
  stack?: Stack;
};

export type SessionState = ReturnType<typeof describe>;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : value == null ? "" : String(value));

export async function readEvent(data: DataApi): Promise<Event> {
  const [record = {}] = await data.list("event");
  return {
    name: text(record.name) || "Our event",
    host: text(record.host),
    room: text(record.room),
    address: text(record.address),
    directions: text(record.directions),
    organizer: text(record.organizer),
    email: text(record.email),
    phone: text(record.phone),
    code_prefix:
      text(record.code_prefix)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 6) || "REG",
    timezone: knownZone(record.timezone),
    list_closes: readTime(record.list_closes) ?? "18:00",
    leave_at_home: Array.isArray(record.leave_at_home) ? record.leave_at_home.map(text).filter(Boolean) : [],
  };
}

export async function readKinds(data: DataApi): Promise<Map<string, Kind>> {
  return new Map(
    (await data.list("kinds")).map((r) => [
      String(r.id),
      {
        id: String(r.id),
        label: text(r.label) || String(r.id),
        places: Math.max(0, Math.floor(Number(r.places) || 0)),
        question: text(r.question),
        example: text(r.example),
        note: text(r.note),
      },
    ]),
  );
}

export async function readSessions(data: DataApi, kinds: Map<string, Kind>): Promise<Session[]> {
  return (await data.list("sessions"))
    .map((r) => {
      const listed = Array.isArray(r.kinds) ? r.kinds.map(text) : [];
      return {
        id: String(r.id),
        title: text(r.title) || String(r.id),
        theme: text(r.theme),
        date: dayOf(r.date) ?? "",
        starts: readTime(r.starts) ?? "",
        ends: readTime(r.ends) ?? "",
        closed: r.closed === true,
        // A session that lists no kind has them all.
        kinds: (listed.length ? listed : [...kinds.keys()]).filter((k) => kinds.has(k)),
      };
    })
    .filter((s) => s.date && s.starts)
    .sort((a, b) => (a.date + a.starts).localeCompare(b.date + b.starts));
}

type Counts = Map<string, { total: number; taken: number; waiting: number }>;
const key = (session: string, kind: string) => `${session}\u0000${kind}`;

async function counts(sql: SqlApi): Promise<Counts> {
  const found: Counts = new Map();
  for (const row of await sql.all("SELECT session, kind, total, taken FROM places"))
    found.set(key(String(row.session), String(row.kind)), {
      total: Number(row.total) || 0,
      taken: Number(row.taken) || 0,
      waiting: 0,
    });
  for (const row of await sql.all("SELECT session, kind, COUNT(*) AS n FROM waitlist GROUP BY session, kind")) {
    const k = key(String(row.session), String(row.kind));
    const was = found.get(k) ?? { total: 0, taken: 0, waiting: 0 };
    found.set(k, { ...was, waiting: Number(row.n) || 0 });
  }
  return found;
}

/**
 * The places of each session still to come, as the Kinds datasource says:
 * a kind's row is made the first time it is asked for, and its total follows
 * the record when the organizer changes it.
 */
async function keepTotals(sql: SqlApi, sessions: Session[], kinds: Map<string, Kind>, known: Counts) {
  for (const session of sessions)
    for (const id of session.kinds) {
      const places = kinds.get(id)!.places;
      const row = known.get(key(session.id, id));
      if (!row || row.total === 0) {
        await sql.run(
          "INSERT OR IGNORE INTO places (session, kind, total, taken) VALUES (?, ?, ?, 0)",
          session.id,
          id,
          places,
        );
        await sql.run(
          "UPDATE places SET total = ? WHERE session = ? AND kind = ? AND total <> ?",
          places,
          session.id,
          id,
          places,
        );
        known.set(key(session.id, id), { total: places, taken: row?.taken ?? 0, waiting: row?.waiting ?? 0 });
      } else if (row.total !== places) {
        await sql.run("UPDATE places SET total = ? WHERE session = ? AND kind = ?", places, session.id, id);
        row.total = places;
      }
    }
}

/** When a session starts, ends, and when its waiting list stops moving, as instants. */
export function timesOf(session: Session, event: Event) {
  const zone = event.timezone;
  const starts = instantAt(session.date, session.starts, zone);
  const ends = session.ends ? instantAt(session.date, session.ends, zone) : new Date(starts.getTime() + 3 * 3_600_000);
  const closes = instantAt(addDays(session.date, -1), event.list_closes, zone);
  return { starts, ends: ends > starts ? ends : new Date(starts.getTime() + 3_600_000), closes };
}

function describe(session: Session, event: Event, kinds: Map<string, Kind>, known: Counts, now: Date) {
  const times = timesOf(session, event);
  const past = now >= times.ends;
  const started = now >= times.starts;
  const frozen = now >= times.closes;
  const open = !past && !started && !frozen && !session.closed;
  const parts = dayParts(session.date);
  const before = dayParts(addDays(session.date, -1));
  const today = zoned(now, event.timezone).date;
  const states: KindState[] = session.kinds.map((id) => {
    const kind = kinds.get(id)!;
    const row = known.get(key(session.id, id));
    const total = row?.total || kind.places;
    const taken = Math.min(total, row?.taken ?? 0);
    const left = total - taken;
    const waiting = row?.waiting ?? 0;
    return {
      ...kind,
      total,
      taken,
      left,
      waiting,
      full: left === 0,
      last: left === 1,
      state: !open ? "closed" : left === 0 ? "full" : left === 1 ? "last" : "open",
    };
  });
  return {
    id: session.id,
    url: `/sessions/${session.id}`,
    title: session.title,
    theme: session.theme,
    date: session.date,
    ...parts,
    date_label: dayLabel(session.date),
    short_label: dayLabel(session.date, false),
    hours: `${timeLabel(session.starts)} to ${timeLabel(session.ends || session.starts)}`,
    starts_label: timeLabel(session.starts),
    ends_label: session.ends ? timeLabel(session.ends) : "",
    starts_at: times.starts.toISOString(),
    ends_at: times.ends.toISOString(),
    closes_at: times.closes.toISOString(),
    /** "6 pm on Friday", the day before. */
    closes_label: `${timeLabel(event.list_closes)} on ${before.weekday}`,
    today: today === session.date,
    tomorrow: addDays(today, 1) === session.date,
    past,
    started,
    /** The organizer closed registrations. */
    closed: session.closed,
    /** The day before's hour has passed: the list no longer moves, a freed place is for whoever walks in. */
    frozen,
    open,
    kinds: states,
    left: states.reduce((n, k) => n + k.left, 0),
    waiting: states.reduce((n, k) => n + k.waiting, 0),
    full: states.every((k) => k.full),
  };
}

/** Everything the pages and actions need at an instant: the event, the kinds, and each session's state. */
export async function snapshot({ data, sql }: { data: DataApi; sql: SqlApi }, now = new Date()) {
  const [event, kinds] = await Promise.all([readEvent(data), readKinds(data)]);
  const sessions = await readSessions(data, kinds);
  const known = await counts(sql);
  const ahead = sessions.filter((s) => timesOf(s, event).ends > now);
  await keepTotals(sql, ahead, kinds, known);
  const described = sessions.map((s) => describe(s, event, kinds, known, now));
  return { event, kinds, sessions: described };
}

/** One session, with how many of each kind came once it is over (the organizer's marks in the Content tab). */
export async function oneSession(context: { data: DataApi; sql: SqlApi }, id: string, now = new Date()) {
  const { event, kinds, sessions } = await snapshot(context, now);
  const session = sessions.find((s) => s.id === id);
  if (session?.past) {
    const records = await context.data.list("registrations");
    for (const kind of session.kinds)
      kind.came = records.filter((r) => r.session === id && r.kind === kind.id && r.status === "came").length;
  }
  return { event, kinds, session };
}
