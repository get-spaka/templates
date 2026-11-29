// The timetable as a calendar (ical-generator): /_server/calendar gives every
// lesson of the next eight weeks, to subscribe to; /_server/calendar/<key>.ics
// gives one booked lesson, the link the booking's answer shows. Each event is
// at the beach's own time, whatever the visitor's calendar.
import ical from "ical-generator";
import { instantAt } from "./lib/time.ts";
import { readKey, slotsAhead } from "./lib/timetable.ts";
import type { Context } from "./lib/types.ts";

export async function route(request: Request, { data, sql }: Context) {
  const url = new URL(request.url);
  const one = /\/_server\/calendar\/([^/]+)\.ics$/.exec(url.pathname)?.[1];
  const key = one ? readKey(decodeURIComponent(one)) : undefined;
  if (one && !key) return new Response("No such lesson.", { status: 404 });
  const { spot, slots } = await slotsAhead({ data, sql }, key ? 28 : 56);
  const chosen = key ? slots.filter((s) => s.date === key.date && s.session === key.session) : slots;
  if (key && !chosen.length) return new Response("That lesson is not on the timetable any more.", { status: 404 });

  const school = spot?.school ?? "Surf school";
  const timeZone = spot?.timezone || "UTC";
  const calendar = ical({
    name: key ? `${school}: your lesson` : `${school}: lessons`,
    prodId: { company: school, product: "lessons" },
  });
  for (const slot of chosen) {
    const start = instantAt(slot.date, slot.time, timeZone);
    calendar.createEvent({
      id: `${slot.key}@${url.host}`,
      start,
      end: new Date(start.getTime() + slot.minutes * 60_000),
      summary: `${slot.title}, ${school}`,
      description: key
        ? "Meet at the van 15 minutes before. Bring a swimsuit, a towel and a warm layer."
        : `${slot.left} of ${slot.places} places left when you subscribed. Book at ${url.origin}/book`,
      location: spot?.address ?? spot?.beach,
      url: `${url.origin}${slot.url}`,
    });
  }
  return new Response(calendar.toString(), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `${key ? "attachment" : "inline"}; filename="${key ? `lesson-${slot0(chosen)}` : "lessons"}.ics"`,
      "cache-control": "no-store",
    },
  });
}

const slot0 = (slots: { date: string }[]) => slots[0]?.date ?? "lesson";
