// One appointment as a calendar file (ical-generator), the "Add to my
// calendar" of the answer and the e-mails: /_server/calendar/<token>.ics. Its
// time is the studio's, written in UTC so every calendar shows it right; the
// address and the private link are in its description.
import ical from "ical-generator";
import { describe, find } from "./lib/state.ts";
import { readStudio } from "./lib/studio.ts";
import { instantAt, readKey } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";

export async function route(request: Request, { data, sql }: Context) {
  const url = new URL(request.url);
  const token = /\/_server\/calendar\/([\w-]+)\.ics$/.exec(url.pathname)?.[1];
  const studio = await readStudio(data);
  const found = token ? await find(sql, data, studio, token) : { state: "unknown" as const };
  if (found.state === "unknown") return new Response("This link doesn't match a booking.", { status: 404 });
  if (found.state === "canceled") return new Response("This appointment was canceled.", { status: 410 });
  const key = readKey(found.start);
  if (!key) return new Response("This appointment has no time.", { status: 404 });

  const { page } = describe(studio, found, url.origin);
  const start = instantAt(key.date, key.minutes, studio.rules.zone);
  const name = String(studio.info.name ?? "Appointment");
  const calendar = ical({ name, prodId: { company: name, product: "appointments" } });
  calendar.createEvent({
    id: `${found.id}@${url.host}`,
    start,
    end: new Date(start.getTime() + found.service.minutes * 60_000),
    summary: `${found.service.name} with ${studio.first}`,
    location: [name, studio.address].filter(Boolean).join(", "),
    description: `${page.address}\n\nTo see, move or cancel it: ${page.link}\n${studio.rules.policy}`,
    url: page.link,
  });
  return new Response(calendar.toString(), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${found.service.id}-${key.date}.ics"`,
      "cache-control": "no-store",
    },
  });
}
