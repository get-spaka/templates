// The free times, for the booking panel. {% load free-times service: …, day: …,
// month: …, start: … %} gives one service's month as the calendar draws it
// (`month`: its days, each free or why not, the months before and after, the
// time off in it), the day chosen (`day`: its free times and its ruler, by
// default the first day of the month with a free time), the time chosen
// (`pick`: by default the day's first), and `next`, the next free time when
// the day or the month has none. With no service, the first one. With
// `token`, the quarters of that private link's appointment count as free, for
// moving it. Never cached: a time taken shows at once.
import { linked, releaseCanceled } from "./lib/appointments.ts";
import { readStudio } from "./lib/studio.ts";
import { clock, readKey, rulerDay } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";
import { bounds, drawDay, monthOf, nextFree, planDay, readTaken, when } from "./lib/week.ts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

export async function load(
  args: { service?: string; day?: string; month?: string; start?: string; token?: string },
  { data, sql }: Context,
) {
  const studio = await readStudio(data);
  const b = bounds(new Date(), studio);
  await releaseCanceled(data, sql, b.today);
  const except = args.token ? (await linked(sql, args.token))?.id : undefined;
  const taken = await readTaken(sql, b.today, b.last, except);
  const zone = studio.rules.zoneName;
  const service = studio.services.find((s) => s.id === args.service) ?? studio.services[0];
  if (!service) return { zone, missing: true };

  // The day chosen, kept between today and the last day open (dates compare as text), or the
  // month's first free day; and the month shown, the chosen day's.
  const start = readKey(args.start);
  const asked = DAY.test(String(args.day ?? "")) ? String(args.day) : start?.date;
  const firstMonth = b.today.slice(0, 7);
  const lastMonth = b.last.slice(0, 7);
  let chosen = asked ? [b.today, asked, b.last].sort()[1]! : undefined;
  let month = chosen?.slice(0, 7);
  if (!month) {
    month = MONTH.test(String(args.month ?? "")) ? [firstMonth, String(args.month), lastMonth].sort()[1]! : firstMonth;
    const first = nextFree(month === firstMonth ? b.today : `${month}-01`, service, studio, b, taken);
    chosen = first && first.date.startsWith(month) ? first.date : undefined;
  }

  const day = chosen ? drawDay(planDay(chosen, service, studio, b, taken)) : null;
  const picked = day?.times.find((t) => t.value === args.start) ?? day?.times[0];
  const pick = picked && {
    ...when(picked.value.slice(0, 10), readKey(picked.value)!.minutes, b),
    at: picked.at,
    /** "Wed 9". */
    day: rulerDay(picked.value.slice(0, 10)),
    /** When it ends: "12:30 pm". */
    until: clock(readKey(picked.value)!.minutes + service.minutes),
  };
  const after = day?.times.length ? undefined : nextFree(chosen ?? `${month}-01`, service, studio, b, taken);
  return {
    zone,
    today: b.today,
    service: {
      id: service.id,
      name: service.name,
      summary: service.summary,
      length: service.length,
      price: service.price,
    },
    month: monthOf(month, service, studio, b, taken),
    day,
    pick: pick ?? null,
    next: after ? { ...when(after.date, after.minutes, b), day: after.date, month: after.date.slice(0, 7) } : null,
  };
}
