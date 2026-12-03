// An appointment is a record of `appointments`, which the studio reads in the
// Content tab, and the quarters it holds in SQL (`holds`), which are where its
// time is kept: two people never hold the same quarter. Its private link is a
// token in `links`, never in the record, which pages read.
import type { Service, Studio } from "./studio.ts";
import { clock, instantAt, longDay, readKey, zoned } from "./time.ts";
import type { DataApi, Row, SqlApi } from "./types.ts";

/** 24 random bytes in base64url: the private link's token. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const isConflict = (error: unknown) =>
  /UNIQUE|constraint/i.test(error instanceof Error ? error.message : String(error));

/**
 * Holds quarters for an appointment, all of them or none, in one statement:
 * false when another appointment holds one of them already.
 */
export async function hold(sql: SqlApi, keys: string[], appointment: string): Promise<boolean> {
  if (!keys.length) return true;
  try {
    await sql.run(
      "INSERT INTO holds (quarter, appointment) SELECT value, ? FROM json_each(?)",
      appointment,
      JSON.stringify(keys),
    );
    return true;
  } catch (error) {
    if (isConflict(error)) return false;
    throw error;
  }
}

/** The appointment a token opens, and the address it was booked on. */
export async function linked(sql: SqlApi, token: unknown): Promise<{ id: string; origin: string } | undefined> {
  const t = String(token ?? "").trim();
  if (!/^[\w-]{8,64}$/.test(t)) return undefined;
  const row = await sql.get("SELECT appointment, origin FROM links WHERE token = ?", t);
  return row ? { id: String(row.appointment), origin: String(row.origin) } : undefined;
}

/** The token of an appointment's private link. */
export async function tokenOf(sql: SqlApi, id: string): Promise<{ token: string; origin: string } | undefined> {
  const row = await sql.get("SELECT token, origin FROM links WHERE appointment = ?", id);
  return row ? { token: String(row.token), origin: String(row.origin) } : undefined;
}

/** The first quarter an appointment holds: its start, "2026-12-08T10:00". */
export async function heldStart(sql: SqlApi, id: string): Promise<string | undefined> {
  const row = await sql.get("SELECT MIN(quarter) AS start FROM holds WHERE appointment = ?", id);
  return row?.start ? String(row.start) : undefined;
}

/** An appointment's record, or undefined. */
export async function recordOf(data: DataApi, id: string): Promise<Row | undefined> {
  return (await data.list("appointments")).find((r) => String(r.id) === id);
}

/** The records canceled in the Content tab still holding quarters let them go, so their times are free again. */
export async function releaseCanceled(data: DataApi, sql: SqlApi, from: string): Promise<void> {
  const held = await sql.all("SELECT DISTINCT appointment FROM holds WHERE quarter >= ?", from);
  if (!held.length) return;
  const canceled = new Set(
    (await data.list("appointments")).filter((r) => r.status === "canceled").map((r) => String(r.id)),
  );
  for (const row of held)
    if (canceled.has(String(row.appointment)))
      await sql.run("DELETE FROM holds WHERE appointment = ?", String(row.appointment));
}

/** When an appointment can no longer be moved or canceled online: so many hours before it starts. */
export function cutoffOf(start: string, studio: Studio): Date | undefined {
  const key = readKey(start);
  if (!key) return undefined;
  return new Date(instantAt(key.date, key.minutes, studio.rules.zone).getTime() - studio.rules.cutoff * 3_600_000);
}

/** The instant an appointment starts. */
export function instantOf(start: string, studio: Studio): Date | undefined {
  const key = readKey(start);
  return key ? instantAt(key.date, key.minutes, studio.rules.zone) : undefined;
}

/** The service a record names, or a stand-in. */
export function serviceOf(studio: Studio, id: unknown): Service | undefined {
  return studio.services.find((s) => s.id === String(id ?? ""));
}

/** "22:00 tonight", or "22:00 on Monday, December 7": the cutoff as an e-mail says it on a day. */
export function cutoffWords(cutoff: Date, studio: Studio, today: string): string {
  const at = zoned(cutoff, studio.rules.zone);
  return at.date === today ? `${clock(at.minutes)} tonight` : `${clock(at.minutes)} on ${longDay(at.date)}`;
}
