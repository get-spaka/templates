// A registration's session as a calendar file: /_server/calendar/<token>.ics,
// the link the answer, the private link's page and the e-mails give. One
// event, at the session's time where it is held (written in UTC, which every
// calendar shows in its own zone), with the room and the private link.

import { addresses, byToken } from "./lib/links.ts";
import { findRegistration } from "./lib/registrations.ts";
import { oneSession } from "./lib/sessions.ts";
import type { Context } from "./lib/types.ts";

const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** A content line folded at 75 octets, as the calendar format asks. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let part = "";
  let size = 0;
  for (const char of line) {
    const n = new TextEncoder().encode(char).length;
    if (size + n > (parts.length ? 74 : 75)) {
      parts.push(part);
      part = "";
      size = 0;
    }
    part += char;
    size += n;
  }
  parts.push(part);
  return parts.join("\r\n ");
}

export async function route(request: Request, context: Context) {
  const url = new URL(request.url);
  const token = /\/_server\/calendar\/([^/]+)\.ics$/.exec(url.pathname)?.[1];
  const link = token ? await byToken(context.sql, decodeURIComponent(token)) : undefined;
  const person = link ? await findRegistration(context.data, link.registration) : undefined;
  if (!link || !person) return new Response("No such registration.", { status: 404 });
  const { event, session } = await oneSession(context, person.session);
  if (!session) return new Response("That session isn't on the list any more.", { status: 404 });
  const kind = session.kinds.find((k) => k.id === person.kind);
  const page = addresses(url.origin, link.token).link;
  const place = [event.room, event.host, event.address].filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${icsText(event.host || event.name)}//${icsText(event.name)}//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${link.token}@${url.host}`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(session.starts_at)}`,
    `DTEND:${stamp(session.ends_at)}`,
    `SUMMARY:${icsText(`${event.name}${session.theme ? `: ${session.theme}` : ""}`)}`,
    `LOCATION:${icsText(place)}`,
    `DESCRIPTION:${icsText(
      [
        kind ? `${kind.label}.` : "",
        person.code ? `Your code: ${person.code}.` : "",
        event.directions,
        `Can't come after all? Free your place: ${page}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )}`,
    `URL:${page}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Response(`${lines.map(fold).join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${session.id}.ics"`,
      "cache-control": "no-store",
    },
  });
}
