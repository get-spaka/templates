// The sheet as the pages and actions see it at an instant: the party, and each
// row of what it needs with its cap (from the row's record of Needs), the spots
// taken (from SQL, server/migrations/) and the first names in it (from the
// records of Sign-ups); each group with what it still needs; and the tally of
// pennants, one per row, filled once its row is full.

import { dayOf, dayParts, hoursLabel, instantAt, knownZone, readTime } from "./time.ts";
import type { DataApi, SqlApi } from "./types.ts";

export type Party = {
  name: string;
  short_name: string;
  date: string;
  starts: string;
  ends: string;
  place: string;
  town: string;
  organizer: string;
  organizer_address: string;
  email: string;
  timezone: string;
};

export type Need = {
  id: string;
  label: string;
  group: string;
  time: string;
  starts: string;
  cap: number;
  asks_note: boolean;
  example: string;
};

export type Face = { initial: string; you: boolean };
export type People = { faces: Face[]; label: string; count: number };

export type Row = Need & {
  taken: number;
  left: number;
  full: boolean;
  /** Spots given back by someone stepping out and not taken again yet. */
  reopened: number;
  /** open (spots left, the party not over), full, or closed (the party is over). */
  state: "open" | "full" | "closed";
  /** "Lemonade stand · 2 – 3 pm", for the e-mails and the private link's page. */
  title: string;
  people: People;
};

export type Group = { id: string; label: string; needed: number; rows: Row[] };

export type Tally = {
  taken: number;
  total: number;
  rows: number;
  full_rows: number;
  flags: { id: string; label: string; full: boolean }[];
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : value == null ? "" : String(value));

export async function readParty(data: DataApi): Promise<Party> {
  const [record = {}] = await data.list("party");
  return {
    name: text(record.name) || "Our party",
    short_name: text(record.short_name) || text(record.name) || "Our party",
    date: dayOf(record.date) ?? "",
    starts: readTime(record.starts) ?? "12:00",
    ends: readTime(record.ends) ?? readTime(record.starts) ?? "18:00",
    place: text(record.place),
    town: text(record.town),
    organizer: text(record.organizer),
    organizer_address: text(record.organizer_address),
    email: text(record.email),
    timezone: knownZone(record.timezone),
  };
}

export async function readGroups(data: DataApi): Promise<{ id: string; label: string }[]> {
  return (await data.list("groups")).map((r) => ({ id: String(r.id), label: text(r.label) || String(r.id) }));
}

export async function readNeeds(data: DataApi): Promise<Need[]> {
  return (await data.list("needs")).map((r) => ({
    id: String(r.id),
    label: text(r.label) || String(r.id),
    group: text(r.group),
    time: text(r.time),
    starts: readTime(r.starts) ?? "",
    cap: Math.max(0, Math.floor(Number(r.how_many) || 0)),
    asks_note: r.asks_note === true,
    example: text(r.example),
  }));
}

/** When the party starts and ends, as instants. */
export function timesOf(party: Party) {
  const starts = party.date ? instantAt(party.date, party.starts, party.timezone) : new Date(8.64e15);
  const end = party.date ? instantAt(party.date, party.ends, party.timezone) : new Date(8.64e15);
  return { starts, ends: end > starts ? end : new Date(starts.getTime() + 3_600_000) };
}

export function describeParty(party: Party, now = new Date()) {
  const { starts, ends } = timesOf(party);
  const parts = party.date ? dayParts(party.date) : { weekday: "", wkd: "", month: "", mon: "", day: "", year: "" };
  const hours = hoursLabel(party.starts, party.ends);
  return {
    ...party,
    ...parts,
    hours,
    /** "Saturday, May 22 · 2 – 6 pm" */
    when: party.date ? `${parts.weekday}, ${parts.month} ${parts.day} · ${hours}` : hours,
    /** "Sat, May 22" */
    short_date: party.date ? `${parts.wkd}, ${parts.mon} ${parts.day}` : "",
    /** "Maple St, between 4th & 6th · Bloomington" */
    where: [party.place, party.town].filter(Boolean).join(" · "),
    started: now >= starts,
    past: now >= ends,
    open: now < ends,
  };
}

export type PartyState = ReturnType<typeof describeParty>;

type Counts = Map<string, { taken: number; cap: number; reopened: number }>;

async function counts(sql: SqlApi): Promise<Counts> {
  const found: Counts = new Map();
  for (const row of await sql.all("SELECT need, taken, cap, reopened FROM takes"))
    found.set(String(row.need), {
      taken: Number(row.taken) || 0,
      cap: Number(row.cap) || 0,
      reopened: Number(row.reopened) || 0,
    });
  return found;
}

/** Each row's line in SQL, made the first time it is asked for; its cap follows the record when the organizer changes it. */
async function keepCaps(sql: SqlApi, needs: Need[], known: Counts) {
  for (const need of needs) {
    const row = known.get(need.id);
    if (!row) {
      await sql.run("INSERT OR IGNORE INTO takes (need, taken, cap) VALUES (?, 0, ?)", need.id, need.cap);
      known.set(need.id, { taken: 0, cap: need.cap, reopened: 0 });
    } else if (row.cap !== need.cap) {
      await sql.run("UPDATE takes SET cap = ? WHERE need = ?", need.cap, need.id);
      row.cap = need.cap;
    }
  }
}

export type Signup = { id: string; name: string; email: string; need: string; note: string; status: string };

/** A collected Markdown field as templates see it, back to plain text for an e-mail. */
export function plain(html: unknown): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

export function signupOf(record: Record<string, unknown>): Signup {
  return {
    id: String(record.id),
    name: text(record.name),
    email: text(record.email).toLowerCase(),
    need: text(record.need),
    note: plain(record.note),
    status: text(record.status) || "in",
  };
}

/** The sign-ups still in, oldest first. */
export async function signupsIn(data: DataApi): Promise<Signup[]> {
  return (await data.list("signups"))
    .slice()
    .sort((a, b) => String(a.submitted ?? a.id).localeCompare(String(b.submitted ?? b.id)))
    .map(signupOf)
    .filter((s) => s.status === "in");
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/**
 * Who is in a row, as a neighbor would say it: "Maya & Jon", "Lena, Omar & 2
 * more", "No one yet". Only first names and their initials ever leave the
 * server, never an e-mail. The spots taken count everyone, the seeds' too, so
 * the names are those with a record and the rest are "more".
 */
export function peopleOf(names: string[], taken: number, you?: string): People {
  const all = names.map(firstName).filter(Boolean);
  if (you !== undefined) all.unshift(firstName(you) || you);
  const count = Math.max(taken, all.length);
  const faces = all
    .slice(0, 3)
    .map((name, i) => ({ initial: name.slice(0, 1).toUpperCase(), you: you !== undefined && i === 0 }));
  const shown = all.slice(0, 2);
  const rest = count - shown.length;
  let label: string;
  if (count === 0) label = "No one yet";
  else if (!shown.length) label = count === 1 ? "1 person in" : `${count} people in`;
  else if (!rest) label = shown.join(" & ");
  else label = `${shown.join(", ")} & ${rest} more`;
  return { faces, label, count };
}

/** Everything the pages and actions need at an instant: the party, the rows by group, and the tally. */
export async function snapshot(
  { data, sql }: { data: DataApi; sql: SqlApi },
  now = new Date(),
  you?: { id: string; name: string },
) {
  const [party, groups, needs, signups] = await Promise.all([
    readParty(data),
    readGroups(data),
    readNeeds(data),
    signupsIn(data),
  ]);
  const known = await counts(sql);
  await keepCaps(sql, needs, known);
  const state = describeParty(party, now);
  const rows: Row[] = needs.map((need) => {
    const line = known.get(need.id) ?? { taken: 0, cap: need.cap, reopened: 0 };
    const cap = line.cap;
    const taken = Math.min(cap, line.taken);
    const mine = signups.filter((s) => s.need === need.id);
    const isYou = you && mine.some((s) => s.id === you.id);
    const names = mine.filter((s) => !isYou || s.id !== you.id).map((s) => s.name);
    const full = taken >= cap;
    return {
      ...need,
      cap,
      taken,
      left: cap - taken,
      full,
      reopened: full ? 0 : Math.min(line.reopened, cap - taken),
      state: !state.open ? "closed" : full ? "full" : "open",
      title: need.time ? `${need.label} · ${need.time}` : need.label,
      people: peopleOf(names, taken, isYou ? you.name : undefined),
    };
  });
  const listed = groups.length ? groups : [...new Set(needs.map((n) => n.group))].map((id) => ({ id, label: id }));
  const known_groups = new Set(listed.map((g) => g.id));
  // A row whose group was removed still shows, under the last group.
  const homeless = rows.filter((r) => !known_groups.has(r.group));
  const grouped: Group[] = listed
    .map((g, i) => {
      const own = rows.filter((r) => r.group === g.id).concat(i === listed.length - 1 ? homeless : []);
      return { id: g.id, label: g.label, needed: own.reduce((n, r) => n + r.left, 0), rows: own };
    })
    .filter((g) => g.rows.length);
  const tally: Tally = {
    taken: rows.reduce((n, r) => n + r.taken, 0),
    total: rows.reduce((n, r) => n + r.cap, 0),
    rows: rows.length,
    full_rows: rows.filter((r) => r.full).length,
    flags: rows.map((r) => ({ id: r.id, label: r.title, full: r.full })),
  };
  return { party: state, groups: grouped, rows, tally, signups };
}
