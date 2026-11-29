// A booking (the Book page's form, posted to /_server/book): the places are
// taken in SQL first, in one statement that refuses to go past the session's
// places, so two people sending at once never overbook it; then the booking
// is added to the Bookings datasource, which the school reads in the Content
// tab, and the places are given back if it is refused. Its answer is shown
// with fragments/booked.liquid.

import { dayLabel, timeLabel } from "./lib/time.ts";
import { readKey, slotsAhead } from "./lib/timetable.ts";
import type { Context } from "./lib/types.ts";

export const answer = "booked";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export async function action(fields: Record<string, string | string[]>, { data, sql }: Context) {
  const key = readKey(one(fields.slot));
  const people = Number(one(fields.people) || "1");
  if (!key) return { problems: ["Choose a lesson time."] };
  if (!Number.isInteger(people) || people < 1 || people > 4)
    return { problems: ["A booking is for 1 to 4 people: write to us for a bigger group."] };
  const { slots } = await slotsAhead({ data, sql }, 28);
  const slot = slots.find((s) => s.date === key.date && s.session === key.session);
  if (!slot) return { problems: ["That lesson is not on the timetable any more: choose another time."] };

  await sql.run("INSERT OR IGNORE INTO seats (day, session, taken) VALUES (?, ?, 0)", slot.date, slot.session);
  const { changes } = await sql.run(
    "UPDATE seats SET taken = taken + ? WHERE day = ? AND session = ? AND taken + ? <= ?",
    people,
    slot.date,
    slot.session,
    people,
    slot.places,
  );
  if (!changes) {
    const row = await sql.get("SELECT taken FROM seats WHERE day = ? AND session = ?", slot.date, slot.session);
    const left = Math.max(0, slot.places - Number(row?.taken ?? 0));
    return {
      problems: [
        left
          ? `Only ${left} ${left === 1 ? "place is" : "places are"} left at ${slot.time_label} on ${slot.day}: book for ${left === 1 ? "one" : left} or choose another time.`
          : `${slot.title} at ${slot.time_label} on ${slot.day} has just filled up: choose another time.`,
      ],
    };
  }

  const added = await data.add("bookings", {
    lesson: slot.title,
    day: slot.date,
    time: slot.time,
    people,
    name: one(fields.name),
    email: one(fields.email),
    phone: one(fields.phone) || undefined,
    sizes: one(fields.sizes) || undefined,
    note: one(fields.note) || undefined,
  });
  if ("problems" in added) {
    await sql.run(
      "UPDATE seats SET taken = MAX(0, taken - ?) WHERE day = ? AND session = ?",
      people,
      slot.date,
      slot.session,
    );
    return { problems: added.problems };
  }
  return {
    name: one(fields.name).split(/\s+/)[0],
    lesson: slot.title,
    url: slot.url,
    day: dayLabel(slot.date, true),
    time: timeLabel(slot.time),
    people,
    left: slot.left - people,
    calendar: `/_server/calendar/${slot.key}.ics`,
  };
}
