// The private link of an idea proposed (Q644): a token drawn at random, kept in
// SQL beside the record it opens, with the author's e-mail and the idea as sent.

import type { SqlApi } from "./types.ts";

export type Link = { token: string; idea: string; email: string; title: string; details: string };

export async function newLink(
  sql: SqlApi,
  idea: string,
  sent: { email: string; title: string; details: string },
  at: Date,
): Promise<string> {
  const token = crypto.randomUUID();
  await sql.run(
    "INSERT INTO links (token, idea, email, title, details, created) VALUES (?, ?, ?, ?, ?, ?)",
    token,
    idea,
    sent.email || null,
    sent.title,
    sent.details || null,
    at.toISOString(),
  );
  return token;
}

export async function byToken(sql: SqlApi, token: string): Promise<Link | undefined> {
  if (!/^[\w-]{6,80}$/.test(token)) return undefined;
  const row = await sql.get("SELECT * FROM links WHERE token = ?", token);
  return row
    ? {
        token: String(row.token),
        idea: String(row.idea),
        email: row.email ? String(row.email) : "",
        title: String(row.title),
        details: row.details ? String(row.details) : "",
      }
    : undefined;
}

/** The private link's address on the site the idea came from. */
export const address = (origin: string | undefined, token: string) =>
  `${origin ?? ""}/mine?t=${encodeURIComponent(token)}`;
