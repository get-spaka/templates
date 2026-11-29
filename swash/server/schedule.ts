// The lessons of the days ahead, each with its places left: the Timetable
// datasource laid out over the next `days` days (14 unless a page says
// otherwise), less the places Bookings took. {% load schedule %} gives
// `schedule.days`, each day with its slots, and `schedule.next`, the first
// few; `lesson: "green-waves"` keeps one lesson's.

import { type Slot, slotsAhead } from "./lib/timetable.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { days?: number; lesson?: string; next?: number }, { data, sql }: Context) {
  const days = Math.min(28, Math.max(1, Number(args.days) || 14));
  let { slots } = await slotsAhead({ data, sql }, days);
  if (args.lesson) slots = slots.filter((slot) => slot.lesson === args.lesson);
  const byDay: { date: string; day: string; slots: Slot[] }[] = [];
  for (const slot of slots) {
    const last = byDay.at(-1);
    if (last?.date === slot.date) last.slots.push(slot);
    else byDay.push({ date: slot.date, day: slot.day, slots: [slot] });
  }
  const open = slots.filter((slot) => !slot.full);
  return { days: byDay, next: open.slice(0, Math.max(1, Number(args.next) || 5)), first: open[0] };
}
