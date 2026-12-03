// A registration as the modules read it: its record (what the visitor wrote,
// and the organizer's fields, status and code), and the e-mails telling the
// ones who moved up from the waiting list.

import { addresses, byRegistration } from "./links.ts";
import * as mail from "./mail.ts";
import type { Event, KindState, SessionState } from "./sessions.ts";
import type { Context, DataApi } from "./types.ts";

export type Registration = mail.Person & { id: string; kind: string; session: string; status: string };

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

export function registrationOf(record: Record<string, unknown>): Registration {
  return {
    id: String(record.id),
    name: String(record.name ?? ""),
    email: String(record.email ?? ""),
    code: String(record.code ?? ""),
    answer: plain(record.answer),
    kind: String(record.kind ?? ""),
    session: String(record.session ?? ""),
    status: String(record.status ?? "registered"),
  };
}

export async function findRegistration(data: DataApi, id: string): Promise<Registration | undefined> {
  const record = (await data.list("registrations")).find((r) => String(r.id) === id);
  return record ? registrationOf(record) : undefined;
}

/** Tells each person who moved up that the place is theirs; answers them, for the organizer's notice. */
export async function tellMovedUp(
  { data, sql, env }: Context,
  ids: string[],
  event: Event,
  session: SessionState,
  kind: KindState,
): Promise<Registration[]> {
  if (!ids.length) return [];
  const records = (await data.list("registrations")).map(registrationOf);
  const told: Registration[] = [];
  for (const id of ids) {
    const person = records.find((r) => r.id === id);
    if (!person) continue;
    const link = await byRegistration(sql, id);
    if (link) await mail.movedUp(env, event, session, kind, person, addresses(link.origin, link.token));
    told.push(person);
  }
  return told;
}
