// Where an appointment stands, read from its private link: its record, the
// time it holds, and whether it can still be moved or canceled online.
import { answerOf } from "./answers.ts";
import { cutoffOf, heldStart, instantOf, linked, recordOf, serviceOf } from "./appointments.ts";
import { decodeEntities, plainText } from "./html.ts";
import type { Service, Studio } from "./studio.ts";
import type { DataApi, Row, SqlApi } from "./types.ts";

export type Found =
  | { state: "unknown" }
  | {
      state: "open" | "locked" | "past" | "canceled";
      id: string;
      token: string;
      origin: string;
      record: Row;
      service: Service;
      start: string;
    };

/** The appointment a token opens, and where it stands now. */
export async function find(sql: SqlApi, data: DataApi, studio: Studio, token: unknown): Promise<Found> {
  const link = await linked(sql, token);
  if (!link) return { state: "unknown" };
  const record = await recordOf(data, link.id);
  const service = record && serviceOf(studio, record.service);
  if (!record || !service) return { state: "unknown" };
  const start = (await heldStart(sql, link.id)) ?? String(record.start ?? "");
  const at = instantOf(start, studio);
  const cutoff = cutoffOf(start, studio);
  const now = Date.now();
  const state =
    record.status === "canceled"
      ? "canceled"
      : record.status === "came" || record.status === "no-show" || !at || at.getTime() <= now
        ? "past"
        : cutoff && cutoff.getTime() <= now
          ? "locked"
          : "open";
  return { state, id: link.id, token: String(token), origin: link.origin, record, service, start };
}

/** The sentence for a link that opens nothing, or an appointment that can no longer change online. */
export const unknownLink = (studio: Studio) =>
  `This link doesn't match a booking. Check the e-mail you got, or call ${studio.first} at ${String(studio.info.phone ?? "")}.`;

export const tooLate = (studio: Studio) =>
  `It's less than ${studio.rules.cutoff} hours to your appointment, so it can't be changed online. Call ${studio.first} at ${String(studio.info.phone ?? "")}.`;

/** Whether the time a link's appointment holds is already past its cutoff, from SQL alone. */
export async function pastCutoff(sql: SqlApi, studio: Studio, token: unknown): Promise<boolean> {
  const link = await linked(sql, token);
  const start = link && (await heldStart(sql, link.id));
  const cutoff = start ? cutoffOf(start, studio) : undefined;
  return !!cutoff && cutoff.getTime() <= Date.now();
}

/** What the pages and e-mails say of a found appointment. */
export function describe(studio: Studio, found: Exclude<Found, { state: "unknown" }>, origin?: string) {
  return answerOf({
    studio,
    service: found.service,
    start: found.start,
    token: found.token,
    origin: origin || found.origin,
    name: decodeEntities(String(found.record.name ?? "")),
    email: decodeEntities(String(found.record.email ?? "")),
    phone: decodeEntities(String(found.record.phone ?? "")),
    note: plainText(String(found.record.note ?? "")),
  });
}
