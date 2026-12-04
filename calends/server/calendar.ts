// A poll's chosen date as a calendar file: /_server/calendar/<poll>.ics, the
// link of the chosen alert and of the e-mail. One event, at the club's time
// where it meets (written in UTC, which every calendar shows in its own
// zone), with the place and the poll's page.

import { readAll } from "./lib/poll.ts";
import { instantAt, readOption, timeLabel } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, ";").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** A content line folded at 75 octets, as the calendar format asks. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let part = "";
  let size = 0;
  for (const char of line) {
    const n = encoder.encode(char).length;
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
  const id = /\/_server\/calendar\/([^/]+)\.ics$/.exec(url.pathname)?.[1];
  const { club, polls } = await readAll(context);
  const poll = id ? polls.find((p) => p.id === decodeURIComponent(id)) : undefined;
  if (!poll) return new Response("No such poll.", { status: 404 });
  const chosen = readOption(poll.chosen);
  if (!chosen) return new Response("This poll's date isn't chosen yet.", { status: 404 });
  const starts = instantAt(chosen.date, chosen.time, club.timezone);
  const ends = new Date(starts.getTime() + club.length * 60_000);
  const place = [poll.place || club.place, poll.place && poll.place !== club.place ? "" : club.address]
    .filter(Boolean)
    .join(", ");
  const page = `${url.origin}/polls/${encodeURIComponent(poll.id)}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${icsText(club.name)}//Calends//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${poll.id}-${stamp(starts.toISOString())}@${url.host}`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(starts.toISOString())}`,
    `DTEND:${stamp(ends.toISOString())}`,
    `SUMMARY:${icsText(`${club.name}: ${poll.book || poll.title}`)}`,
    `LOCATION:${icsText(place)}`,
    `DESCRIPTION:${icsText([`${poll.title}, at ${timeLabel(chosen.time)}.`, poll.book && `We're reading ${poll.book}.`, page].filter(Boolean).join("\n"))}`,
    `URL:${page}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Response(`${lines.map(fold).join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${poll.id}.ics"`,
      "cache-control": "no-store",
    },
  });
}
