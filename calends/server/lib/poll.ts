// What every module shares: the club, its polls (records of Polls), the
// answers kept in SQL, and the poll as the pages draw it: each date's counts,
// its shade, the lead and the month.

import { dayOf, dayParts, instantAt, knownZone, monthDays, ordinal, readOption, timeLabel, zoned } from "./time.ts";
import type { Context, SqlApi } from "./types.ts";

export type Mark = "yes" | "maybe" | "no";
export const MARKS: Mark[] = ["yes", "maybe", "no"];

export type Club = {
  name: string;
  mark: string;
  city: string;
  place: string;
  address: string;
  host: string;
  email: string;
  timezone: string;
  length: number;
};

export type Poll = {
  id: string;
  title: string;
  question: string;
  book: string;
  place: string;
  note: string;
  /** Each date as "2027-01-14 19:00", earliest first. */
  options: string[];
  deadline: string;
  /** One of the options, or "". */
  chosen: string;
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : value == null ? "" : String(value));

/** A date as the answers keep it: "2027-01-14 19:00". */
export const optionOf = (value: unknown): string | undefined => {
  const read = readOption(value);
  return read ? `${read.date} ${read.time}` : undefined;
};

/** The field a date's mark is sent in: mark-2027-01-14T19-00. */
export const fieldOf = (option: string) => `mark-${option.replace(" ", "T").replace(":", "-")}`;

export function clubOf(record: Record<string, unknown> | undefined): Club {
  const r = record ?? {};
  return {
    name: text(r.name) || "Our club",
    mark: text(r.mark),
    city: text(r.city),
    place: text(r.place),
    address: text(r.address),
    host: text(r.host),
    email: text(r.email),
    timezone: knownZone(r.timezone),
    length: Number(r.length) > 0 ? Number(r.length) : 120,
  };
}

export function pollOf(record: Record<string, unknown>): Poll {
  const options = (Array.isArray(record.options) ? record.options : [])
    .map(optionOf)
    .filter((o): o is string => !!o)
    .filter((o, i, all) => all.indexOf(o) === i)
    .sort();
  const chosen = optionOf(record.chosen) ?? "";
  return {
    id: text(record.id),
    title: text(record.title),
    question: text(record.question),
    book: text(record.book),
    place: text(record.place),
    note: text(record.note),
    options,
    deadline: dayOf(record.deadline) ?? options[0]?.slice(0, 10) ?? "",
    chosen: options.includes(chosen) ? chosen : "",
  };
}

export async function readAll(context: Pick<Context, "data">) {
  const club = clubOf((await context.data.list("club"))[0]);
  const polls = (await context.data.list("polls")).map(pollOf).filter((p) => p.id && p.options.length);
  return { club, polls };
}

/** The instant answers close: the end of the deadline's day, at the club. */
export function closesAt(poll: Poll, club: Club): Date {
  const [y, m, d] = poll.deadline.split("-").map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return instantAt(next, "00:00", club.timezone);
}

export const isOpen = (poll: Poll, club: Club, now: Date) => !poll.chosen && now < closesAt(poll, club);

/** The poll the home page shows: the open one closing first, else the last chosen, else the first. */
export function currentPoll(polls: Poll[], club: Club, now: Date): Poll | undefined {
  const open = polls.filter((p) => isOpen(p, club, now)).sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (open[0]) return open[0];
  const chosen = polls.filter((p) => p.chosen).sort((a, b) => b.chosen.localeCompare(a.chosen));
  return chosen[0] ?? polls[0];
}

export type Answer = {
  id: number;
  name: string;
  note: string;
  email: string;
  token: string;
  created: string;
  marks: Record<string, Mark>;
};

export async function answersOf(sql: SqlApi, poll: string): Promise<Answer[]> {
  const rows = await sql.all(
    "SELECT id, name, note, email, token, created FROM answers WHERE poll = ? ORDER BY created, id",
    poll,
  );
  const marks = await sql.all(
    "SELECT m.answer, m.option, m.value FROM marks m JOIN answers a ON a.id = m.answer WHERE a.poll = ?",
    poll,
  );
  const byAnswer = new Map<number, Record<string, Mark>>();
  for (const m of marks) {
    const id = Number(m.answer);
    const all = byAnswer.get(id) ?? {};
    all[String(m.option)] = String(m.value) as Mark;
    byAnswer.set(id, all);
  }
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    note: r.note ? String(r.note) : "",
    email: r.email ? String(r.email) : "",
    token: String(r.token),
    created: String(r.created),
    marks: byAnswer.get(Number(r.id)) ?? {},
  }));
}

/** "Ana" → A, "June Okafor" → JO. */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0]!.toUpperCase())
    .join("");

/** "A", "A and B", "A, B and C". */
const listed = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A date of a poll as the pages draw it. */
function dateOf(option: string, answers: Answer[]) {
  const { date, time } = readOption(option)!;
  const p = dayParts(date);
  const people: Record<Mark, { name: string; initials: string }[]> = { yes: [], maybe: [], no: [] };
  for (const a of answers) {
    const v = a.marks[option];
    if (v) people[v].push({ name: a.name, initials: initialsOf(a.name) });
  }
  const yes = people.yes.length;
  const maybe = people.maybe.length;
  const no = people.no.length;
  const total = yes + maybe + no;
  const can = yes + maybe;
  // The shade: none with no one able to come; then under a third, up to two thirds, more.
  const step = !total || !can ? 0 : can * 3 < total ? 1 : can * 3 <= 2 * total ? 2 : 3;
  return {
    option,
    key: option.replace(" ", "T"),
    field: fieldOf(option),
    date,
    time,
    time_label: timeLabel(time),
    weekday: p.weekday,
    wkd: p.wkd,
    month: p.month,
    mon: p.mon,
    day: p.day,
    label: `${p.weekday}, ${p.month} ${p.day}`,
    short: `${p.wkd}, ${p.mon} ${p.day}`,
    nth: `${p.weekday} the ${ordinal(p.day)}`,
    yes,
    maybe,
    no,
    can,
    total,
    step,
    counts: [`${yes} yes`, maybe ? `${maybe} if need be` : "", no ? `${no} no` : ""].filter(Boolean).join(" · "),
    people,
    lead: false,
    level: false,
    chosen: false,
    selected: false,
    aria: "",
  };
}

export type DateView = ReturnType<typeof dateOf>;

/** The lead: the dates most can come to (yes and if need be), more yes winning a tie, still equal level. */
function leadOf(dates: DateView[]): DateView[] {
  const best = dates.reduce<DateView[]>((top, d) => {
    if (!d.can) return top;
    const t = top[0];
    if (!t || d.can > t.can || (d.can === t.can && d.yes > t.yes)) return [d];
    if (d.can === t.can && d.yes === t.yes) return [...top, d];
    return top;
  }, []);
  return best;
}

export type Mine = { token: string; name: string; note: string; email: string; marks: Record<string, Mark> };

/** The poll as a page draws it: its dates with their counts and shades, the lead, the month, the selected date. */
export function viewOf(
  club: Club,
  poll: Poll,
  answers: Answer[],
  now: Date,
  options: { selected?: string; others?: Poll[]; url?: string } = {},
) {
  const place = poll.place || club.place;
  const dates = poll.options.map((o) => dateOf(o, answers));
  const chosen = dates.find((d) => d.option === poll.chosen);
  const lead = chosen ? [chosen] : leadOf(dates);
  for (const d of lead) {
    if (chosen) d.chosen = true;
    else if (lead.length > 1) d.level = true;
    else d.lead = true;
  }
  for (const d of dates) {
    d.aria = d.total
      ? `${d.label}: ${d.can} of ${d.total} can come${d.chosen ? ", chosen" : d.lead ? ", leading" : d.level ? ", level for the lead" : ""}`
      : `${d.label}: proposed, no answers yet${d.chosen ? ", chosen" : ""}`;
  }
  const wanted = String(options.selected ?? "").slice(0, 10);
  const selected = dates.find((d) => d.date === wanted) ?? chosen ?? lead[0] ?? dates[0]!;
  selected.selected = true;

  const open = isOpen(poll, club, now);
  const state = poll.chosen ? "chosen" : open ? "open" : "closed";
  const n = answers.length;

  let leadText: string;
  if (chosen) leadText = `We're meeting ${chosen.label} at ${chosen.time_label}, at ${place}.`;
  else if (!lead.length)
    leadText = n ? "No one can come on any of these dates yet." : "No one has answered yet. Be the first.";
  else if (lead.length > 1) leadText = `Level: ${listed(lead.map((d) => d.nth))}, ${lead[0]!.can} each.`;
  else {
    const d = lead[0]!;
    leadText = `${d.nth} suits the most: ${d.can} of ${d.total} can come${d.maybe ? `, ${d.maybe} of them if need be` : ""}.${d.no ? ` ${d.no} can't.` : ""}`;
  }

  // "7 pm at Café Ocotillo, Saturday at 4": the time most dates share, then the others.
  const times = new Map<string, number>();
  for (const d of dates) times.set(d.time, (times.get(d.time) ?? 0) + 1);
  const usual = [...times.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const others = dates
    .filter((d) => d.time !== usual)
    .map((d) => `${d.weekday} at ${d.time_label.replace(/ pm$/, "")}`);
  const when = [`${timeLabel(usual)} at ${place}`, ...others].join(", ");

  const today = zoned(now, club.timezone).date;
  const months = [...new Set(dates.map((d) => d.date.slice(0, 7)))].map((ym) => {
    const [y, m] = ym.split("-").map(Number) as [number, number];
    const days = monthDays(y, m);
    const first = dayParts(days[0]!);
    const cells = [
      ...Array.from({ length: first.column }, () => ({ pad: true })),
      ...days.map((date) => {
        const d = dates.find((x) => x.date === date);
        return {
          pad: false,
          n: Number(date.slice(8)),
          date,
          past: date < today,
          today: date === today,
          proposed: !!d,
          d: d ?? null,
        };
      }),
    ];
    return { label: `${first.month} ${first.year}`, key: ym, cells };
  });

  const closes = dayParts(poll.deadline);
  return {
    id: poll.id,
    url: options.url ?? `/polls/${poll.id}`,
    title: poll.title,
    question: poll.question,
    book: poll.book,
    note: poll.note,
    place,
    address: poll.place && poll.place !== club.place ? "" : club.address,
    when,
    state,
    open,
    deadline: poll.deadline,
    closes_short: `${closes.mon} ${closes.day}`,
    closes_label: `${closes.weekday}, ${closes.month} ${closes.day}`,
    answers: n,
    answers_label: plural(n, "answer", "answers"),
    dates,
    selected,
    lead: { kind: chosen ? "chosen" : lead.length > 1 ? "level" : lead.length ? "one" : "none", text: leadText },
    chosen: chosen ?? null,
    calendar: chosen ? `/_server/calendar/${encodeURIComponent(poll.id)}.ics` : "",
    months,
    notes: answers.filter((a) => a.note).map((a) => ({ name: a.name, initials: initialsOf(a.name), note: a.note })),
    past: (options.others ?? [])
      .filter((p) => p.id !== poll.id && p.chosen)
      .sort((a, b) => b.chosen.localeCompare(a.chosen))
      .map((p) => {
        const d = dayParts(p.chosen.slice(0, 10));
        return {
          id: p.id,
          url: `/polls/${p.id}`,
          title: p.title,
          book: p.book,
          chosen_short: `${d.wkd}, ${d.mon} ${d.day}`,
        };
      }),
    rule: "A date's count is everyone who said yes or if need be; between equal counts, more yes wins.",
  };
}

export type PollView = ReturnType<typeof viewOf>;

/** The answer a private link opens: its token, its poll's id and the row. */
export async function byToken(sql: SqlApi, token: string) {
  if (!/^[\w-]{6,80}$/.test(token)) return undefined;
  const row = await sql.get("SELECT id, poll, name, note, email, token FROM answers WHERE token = ?", token);
  if (!row) return undefined;
  const marks: Record<string, Mark> = {};
  for (const m of await sql.all("SELECT option, value FROM marks WHERE answer = ?", Number(row.id)))
    marks[String(m.option)] = String(m.value) as Mark;
  return {
    id: Number(row.id),
    poll: String(row.poll),
    name: String(row.name),
    note: row.note ? String(row.note) : "",
    email: row.email ? String(row.email) : "",
    token: String(row.token),
    marks,
  };
}

/** The private link's address, on the site an answer came from. */
export const linkOf = (origin: string | undefined, token: string) =>
  `${origin ?? ""}/answer?t=${encodeURIComponent(token)}`;

/** Reads an answer's fields: a first name, a mark for every date, a note and an e-mail, each checked. */
export function readFields(fields: Record<string, string | string[]>, poll: Poll, dates: DateView[]) {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  const name = one(fields.name).replace(/\s+/g, " ").slice(0, 60);
  const note = one(fields.note).replace(/\s+/g, " ").slice(0, 200);
  const email = one(fields.email).slice(0, 200);
  const problems: string[] = [];
  if (!name) problems.push("Write your first name, so that the others know who's coming.");
  const marks: Record<string, Mark> = {};
  const missing: string[] = [];
  for (const o of poll.options) {
    const v = one(fields[fieldOf(o)]);
    if (MARKS.includes(v as Mark)) marks[o] = v as Mark;
    else missing.push(dates.find((d) => d.option === o)?.nth ?? o);
  }
  if (missing.length === poll.options.length) problems.push("Choose yes, if need be or no for each date.");
  else if (missing.length) problems.push(`Choose yes, if need be or no for ${listed(missing)}.`);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    problems.push("That e-mail doesn't look right. Leave it empty if you'd rather not give one.");
  return { name, note, email, marks, problems };
}

/** The marks of an answer, in one statement: all of them, or none. */
export async function writeMarks(sql: SqlApi, answer: number, marks: Record<string, Mark>) {
  const entries = Object.entries(marks);
  if (!entries.length) return;
  await sql.run(
    `INSERT OR REPLACE INTO marks (answer, option, value) VALUES ${entries.map(() => "(?, ?, ?)").join(", ")}`,
    ...entries.flatMap(([option, value]) => [answer, option, value]),
  );
}

/** The page an answer was sent from, when it is one of this site's: its links lead back there. */
export function ownPage(url: string): string | undefined {
  // No space or control character either: a browser drops some, which could make "/\t/x" another site's.
  const plain = [...url].every((c) => c.charCodeAt(0) > 32 && c.charCodeAt(0) !== 127);
  return plain && /^\/(?![/\\])/.test(url) ? url : undefined;
}
