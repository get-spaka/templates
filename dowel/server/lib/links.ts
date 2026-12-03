// A registration's short code, said at the door (FIX-4F7Q), and its private
// link's token, kept in SQL beside the registration it opens (Q644).

import type { DataApi, SqlApi } from "./types.ts";

/** Letters and figures that cannot be misread: no 0, O, 1 or I. 32 of them, so each byte picks one evenly. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const draw = (prefix: string) =>
  `${prefix}-${[...crypto.getRandomValues(new Uint8Array(4))].map((b) => ALPHABET[b % 32]).join("")}`;

/** A code no registration has yet. */
export async function newCode(data: DataApi, prefix: string): Promise<string> {
  const taken = new Set((await data.list("registrations")).map((r) => String(r.code ?? "")));
  let code = draw(prefix);
  for (let i = 0; i < 20 && taken.has(code); i++) code = draw(prefix);
  return code;
}

export type Link = { token: string; registration: string; canceled?: string; origin?: string };

const linkOf = (row: Record<string, unknown> | undefined): Link | undefined =>
  row
    ? {
        token: String(row.token),
        registration: String(row.registration),
        canceled: row.canceled ? String(row.canceled) : undefined,
        origin: row.origin ? String(row.origin) : undefined,
      }
    : undefined;

/** A new private link for a registration, drawn at random. */
export async function newLink(
  sql: SqlApi,
  registration: string,
  origin: string | undefined,
  at: Date,
): Promise<string> {
  const token = crypto.randomUUID();
  await sql.run(
    "INSERT INTO links (token, registration, created, origin) VALUES (?, ?, ?, ?)",
    token,
    registration,
    at.toISOString(),
    origin ?? null,
  );
  return token;
}

export async function byToken(sql: SqlApi, token: string): Promise<Link | undefined> {
  if (!/^[\w-]{6,80}$/.test(token)) return undefined;
  return linkOf(await sql.get("SELECT * FROM links WHERE token = ?", token));
}

export async function byRegistration(sql: SqlApi, registration: string): Promise<Link | undefined> {
  return linkOf(await sql.get("SELECT * FROM links WHERE registration = ?", registration));
}

/** Marks a link's registration canceled, once: true for the one request that did it. */
export async function markCanceled(sql: SqlApi, token: string, at: Date): Promise<boolean> {
  const { changes } = await sql.run(
    "UPDATE links SET canceled = ? WHERE token = ? AND canceled IS NULL",
    at.toISOString(),
    token,
  );
  return changes > 0;
}

/** The private link's address, and its calendar's, on the site a registration came from. */
export function addresses(origin: string | undefined, token: string) {
  const base = origin ?? "";
  return {
    link: `${base}/registration?t=${encodeURIComponent(token)}`,
    calendar: `${base}/_server/calendar/${encodeURIComponent(token)}.ics`,
  };
}
