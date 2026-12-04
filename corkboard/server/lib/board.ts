// The board as the pages show it: the approved ideas (the records of Ideas the
// maker has read; those waiting are not in data.list), each with its votes
// counted in SQL, its status's words and where it stands on the ladder.

import type { Context, DataApi, SqlApi } from "./types.ts";

export const STATUSES = ["proposed", "planned", "under-way", "done", "not-now"] as const;
export type Status = (typeof STATUSES)[number];

export type Idea = {
  id: string;
  title: string;
  details: string;
  name: string;
  status: Status;
  status_label: string;
  reply: string;
  /** The day of the reply, "2027-02-03"; the instant it was sent. */
  replied: string;
  submitted: string;
  url: string;
  count: number;
  counted: boolean;
  /** Where it stands on the ladder: 1 proposed to 4 done; 0 for not now. */
  step: number;
};

export type Chip = { id: string; label: string; count: number; on: boolean; empty: string };

/** A day as pages' date filter reads it, "2027-02-03", whatever form the record holds it in. */
export function dayOf(value: unknown): string {
  const text = value instanceof Date ? value.toISOString() : String(value ?? "");
  return /^\d{4}-\d{2}-\d{2}/.exec(text)?.[0] ?? "";
}

/** A browser's voter id, as scripts/voter.js draws it; anything else is no voter. */
export const voterOf = (value: unknown): string => {
  const text = String(value ?? "").trim();
  return /^[\w-]{8,64}$/.test(text) ? text : "";
};

const text = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

async function labels(data: DataApi): Promise<Map<string, Record<string, unknown>>> {
  return new Map((await data.list("statuses")).map((s) => [text(s.id), s]));
}

async function counts(sql: SqlApi): Promise<Map<string, number>> {
  const rows = await sql.all("SELECT idea, COUNT(*) AS n FROM votes GROUP BY idea");
  return new Map(rows.map((r) => [text(r.idea), Number(r.n)]));
}

async function countedBy(sql: SqlApi, voter: string): Promise<Set<string>> {
  if (!voter) return new Set();
  return new Set((await sql.all("SELECT idea FROM votes WHERE voter = ?", voter)).map((r) => text(r.idea)));
}

/** Every approved idea, counted, newest first. */
export async function ideas(
  context: Context,
  voter = "",
): Promise<{ ideas: Idea[]; statuses: Map<string, Record<string, unknown>> }> {
  const [records, statuses, votes, mine] = await Promise.all([
    context.data.list("ideas"),
    labels(context.data),
    counts(context.sql),
    countedBy(context.sql, voter),
  ]);
  const list = records.map((r): Idea => {
    const id = text(r.id);
    const status = (STATUSES as readonly string[]).includes(text(r.status)) ? (text(r.status) as Status) : "proposed";
    return {
      id,
      title: text(r.title),
      details: text(r.details),
      name: text(r.name),
      status,
      status_label: text(statuses.get(status)?.label) || status,
      reply: text(r.reply),
      replied: dayOf(r.replied),
      submitted: text(r.submitted),
      url: `/idea?id=${encodeURIComponent(id)}`,
      count: votes.get(id) ?? 0,
      counted: mine.has(id),
      step: status === "not-now" ? 0 : STATUSES.indexOf(status) + 1,
    };
  });
  return { ideas: list, statuses };
}

export type Sort = "votes" | "new";
export const sortOf = (value: unknown): Sort => (text(value) === "new" ? "new" : "votes");

/** Most votes first, the newest first among equals; or the newest first. Records come newest first. */
export function sorted(list: Idea[], sort: Sort): Idea[] {
  if (sort === "new") return list;
  return list
    .map((idea, i) => ({ idea, i }))
    .sort((a, b) => b.idea.count - a.idea.count || a.i - b.i)
    .map((x) => x.idea);
}

/** The chips: All, then each status with its count. */
export function chips(list: Idea[], statuses: Map<string, Record<string, unknown>>, on: string): Chip[] {
  return [
    { id: "", label: "All", count: list.length, on: !on, empty: "No idea on the board yet." },
    ...STATUSES.map((id) => ({
      id,
      label: text(statuses.get(id)?.label) || id,
      count: list.filter((i) => i.status === id).length,
      on: on === id,
      empty: text(statuses.get(id)?.empty) || "Nothing here yet.",
    })),
  ];
}

const SMALL = new Set(
  "the and for with from that this our more some any can are was were has have not but you your all its into out about a an of to in on at by or is it be we us".split(
    " ",
  ),
);

/** A title's words that say something: "Sunday hours" from "Open on Sunday, more hours". */
export function words(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .split(/[^a-z0-9]+/)
      .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w))
      .filter((w) => w.length >= 3 && !SMALL.has(w)),
  );
}

/** Up to three ideas whose titles share words with the one being typed, the most shared first. */
export function similar(list: Idea[], typed: string): Idea[] {
  const mine = words(typed);
  if (!mine.size) return [];
  return list
    .map((idea) => ({ idea, shared: [...words(idea.title)].filter((w) => mine.has(w)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || b.idea.count - a.idea.count)
    .slice(0, 3)
    .map((x) => x.idea);
}
