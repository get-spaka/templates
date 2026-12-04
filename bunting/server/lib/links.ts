// The private links (Q644): one token per e-mail, drawn at random and kept in
// SQL, never in a record, which opens /mine?t=<token>: every row that person
// is in, and a way to step out of each.

import type { SqlApi } from "./types.ts";

export type Link = { token: string; email: string; origin?: string };

const linkOf = (row: Record<string, unknown> | undefined): Link | undefined =>
  row
    ? { token: String(row.token), email: String(row.email), origin: row.origin ? String(row.origin) : undefined }
    : undefined;

/**
 * The link for an e-mail, made the first time it signs up: `fresh` is true for
 * the one request that made it, so the answer shows it then. Two sign-ups from
 * one e-mail at once share one link.
 */
export async function linkFor(
  sql: SqlApi,
  email: string,
  origin: string | undefined,
  at: Date,
): Promise<Link & { fresh: boolean }> {
  const { changes } = await sql.run(
    "INSERT OR IGNORE INTO links (token, email, created, origin) VALUES (?, ?, ?, ?)",
    crypto.randomUUID(),
    email,
    at.toISOString(),
    origin ?? null,
  );
  const link = linkOf(await sql.get("SELECT * FROM links WHERE email = ?", email))!;
  return { ...link, fresh: changes > 0 };
}

export async function byToken(sql: SqlApi, token: string): Promise<Link | undefined> {
  if (!/^[\w-]{6,80}$/.test(token)) return undefined;
  return linkOf(await sql.get("SELECT * FROM links WHERE token = ?", token));
}

export async function byEmail(sql: SqlApi, email: string): Promise<Link | undefined> {
  return linkOf(await sql.get("SELECT * FROM links WHERE email = ?", email));
}

/** The private link's address, on the site the sign-up came from. */
export const address = (origin: string | undefined, token: string) =>
  `${origin ?? ""}/mine?t=${encodeURIComponent(token)}`;
