// The places and the waiting list, in SQL (server/migrations/), each change one
// statement that holds when two people click at once:
// - a place is taken only while one is left and nobody is waiting for it, so a
//   newcomer never jumps the line;
// - a freed place passes straight to the first person waiting, who leaves the
//   list in the statement that names them: the count never drops in between.

import type { Context, SqlApi } from "./types.ts";

/** Takes a place of a kind for a newcomer: true when one was left, and nobody was waiting for it. */
export async function take(sql: SqlApi, session: string, kind: string): Promise<boolean> {
  const { changes } = await sql.run(
    `UPDATE places SET taken = taken + 1
     WHERE session = ? AND kind = ? AND taken < total
       AND NOT EXISTS (SELECT 1 FROM waitlist WHERE session = ? AND kind = ?)`,
    session,
    kind,
    session,
    kind,
  );
  return changes > 0;
}

/** Gives a place back: a registration refused, a canceled place nobody waits for. */
export async function giveBack(sql: SqlApi, session: string, kind: string): Promise<void> {
  await sql.run("UPDATE places SET taken = taken - 1 WHERE session = ? AND kind = ? AND taken > 0", session, kind);
}

/** Puts a registration at the end of a kind's waiting list. */
export async function join(sql: SqlApi, registration: string, session: string, kind: string, at: Date): Promise<void> {
  await sql.run(
    "INSERT OR IGNORE INTO waitlist (registration, session, kind, joined) VALUES (?, ?, ?, ?)",
    registration,
    session,
    kind,
    at.toISOString(),
  );
}

/** Takes a registration off the waiting list: true when it was on it. */
export async function leave(sql: SqlApi, registration: string): Promise<boolean> {
  const { changes } = await sql.run("DELETE FROM waitlist WHERE registration = ?", registration);
  return changes > 0;
}

/** A registration's place in its line, 1 for the first; undefined when it is not waiting. */
export async function rankOf(sql: SqlApi, registration: string): Promise<number | undefined> {
  const row = await sql.get(
    `SELECT COUNT(*) AS rank FROM waitlist AS w, waitlist AS me
     WHERE me.registration = ? AND w.session = me.session AND w.kind = me.kind
       AND (w.joined < me.joined OR (w.joined = me.joined AND w.rowid <= me.rowid))`,
    registration,
  );
  const rank = Number(row?.rank) || 0;
  return rank > 0 ? rank : undefined;
}

/**
 * The first person waiting for a kind gets a place that is already theirs to
 * take (a cancellation's, or one taken for them): they leave the list in one
 * statement, and their record says registered. A record the organizer deleted
 * meanwhile is passed over for the next in line. Answers who moved up.
 */
export async function passOn({ sql, data }: Context, session: string, kind: string): Promise<string | undefined> {
  for (;;) {
    const [row] = await sql.all(
      `DELETE FROM waitlist WHERE registration = (
         SELECT registration FROM waitlist WHERE session = ? AND kind = ? ORDER BY joined, rowid LIMIT 1
       ) RETURNING registration`,
      session,
      kind,
    );
    if (!row) return undefined;
    const id = String(row.registration);
    try {
      await data.set("registrations", id, { status: "registered" });
      return id;
    } catch {
      // Deleted in the Content tab: the place goes to the next person waiting.
    }
  }
}

/**
 * While a kind has a place free and someone waiting (the organizer added
 * places, or a cancellation crossed a registration), the first in line moves
 * up. Answers who did, in order.
 */
export async function fill(context: Context, session: string, kind: string): Promise<string[]> {
  const moved: string[] = [];
  for (let i = 0; i < 100; i++) {
    const { changes } = await context.sql.run(
      `UPDATE places SET taken = taken + 1
       WHERE session = ? AND kind = ? AND taken < total
         AND EXISTS (SELECT 1 FROM waitlist WHERE session = ? AND kind = ?)`,
      session,
      kind,
      session,
      kind,
    );
    if (!changes) break;
    const id = await passOn(context, session, kind);
    if (!id) {
      await giveBack(context.sql, session, kind);
      break;
    }
    moved.push(id);
  }
  return moved;
}
