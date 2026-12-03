// The free times, for the pages. {% load free-times %} gives each service's
// next free time, for the home page's index: `free-times.services[id].next`.
// {% load free-times service: record.id, week: params.week %} gives that
// service's week from a day (today by default) as the rulers draw it:
// `days`, each with its hours of four quarters, `scale`, `week` with its
// neighbors, and `next`, the next free time when this week has none. With
// `token`, the quarters of that private link's appointment count as free, for
// moving it. Never cached: a time taken shows at once.
import { linked, releaseCanceled } from "./lib/appointments.ts";
import { readStudio } from "./lib/studio.ts";
import { addDays } from "./lib/time.ts";
import type { Context } from "./lib/types.ts";
import { bounds, nextFree, planDay, readTaken, scaleOf, weekLabel, when } from "./lib/week.ts";

export async function load(args: { service?: string; week?: string; token?: string }, { data, sql }: Context) {
  const studio = await readStudio(data);
  const b = bounds(new Date(), studio);
  await releaseCanceled(data, sql, b.today);
  const except = args.token ? (await linked(sql, args.token))?.id : undefined;
  const taken = await readTaken(sql, b.today, b.last, except);
  const zone = studio.rules.zoneName;

  if (!args.service) {
    const services: Record<string, { next: ReturnType<typeof when> | null }> = {};
    for (const service of studio.services) {
      const next = nextFree(b.today, service, studio, b, taken);
      services[service.id] = { next: next ? when(next.date, next.minutes, b) : null };
    }
    return { zone, services };
  }

  const service = studio.services.find((s) => s.id === args.service);
  if (!service) return { zone, missing: true };
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(String(args.week ?? "")) ? String(args.week) : b.today;
  // The day asked, kept between today and the last day open (dates compare as text).
  const from = [b.today, asked, b.last].sort()[1]!;
  const days = Array.from({ length: 7 }, (_, i) => planDay(addDays(from, i), service, studio, b, taken));
  const free = days.reduce((n, d) => n + d.free, 0);
  const after = free ? undefined : nextFree(addDays(from, 7), service, studio, b, taken);
  const scale = scaleOf(studio);
  const prev = from > b.today ? addDays(from, -7) : undefined;
  const next = addDays(from, 7) <= b.last ? addDays(from, 7) : undefined;
  return {
    zone,
    service: { id: service.id, name: service.name, length: service.length, price: service.price },
    week: {
      from,
      label: weekLabel(from),
      today: from === b.today,
      prev: prev && prev < b.today ? b.today : prev,
      next,
    },
    scale: {
      quarters: (scale.to - scale.from) / 15,
      hours: Array.from({ length: (scale.to - scale.from) / 60 }, (_, i) => String(scale.from / 60 + i)),
    },
    days,
    free,
    next: after ? { ...when(after.date, after.minutes, b), week: after.date } : null,
  };
}
