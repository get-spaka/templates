// The studio as its datasources describe it: who and where (`studio`), what
// can be booked (`services`), its week (`hours`), its days off (`time-off`)
// and its rules (`booking-rules`), read once per request.
import { decodeEntities } from "./html.ts";
import { dayOf, knownZone, minutesOf } from "./time.ts";
import type { DataApi, Row } from "./types.ts";

export type Rules = {
  /** The studio's time zone, as America/Denver. */
  zone: string;
  /** "Mountain Time". */
  zoneName: string;
  /** Times offered every so many minutes, a multiple of the quarter hour. */
  step: number;
  /** Booked at least so many hours ahead. */
  notice: number;
  /** Open so many weeks ahead. */
  weeks: number;
  /** Moved or canceled online until so many hours before. */
  cutoff: number;
  policy: string;
};

export type Service = {
  id: string;
  name: string;
  summary: string;
  /** Its length and the time kept free after it, in minutes, each rounded up to the quarter hour. */
  minutes: number;
  buffer: number;
  price: string;
  bring: string;
  /** "2 h", "45 min". */
  length: string;
};

export type Span = { opens: number; closes: number };

export type Studio = {
  /** The studio's record: name, person, address, phone, e-mail… */
  info: Row;
  /** The first name of the person booked with: "Ines". */
  first: string;
  /** One line of address: "214 Pine Street, Unit B, Fort Collins, Colorado 80524". */
  address: string;
  rules: Rules;
  services: Service[];
  /** The opening hours by weekday ("tuesday"), in order. */
  hours: Map<string, Span[]>;
  off: { from: string; to: string; note: string }[];
};

const text = (value: unknown) =>
  decodeEntities(typeof value === "string" ? value.trim() : value == null ? "" : String(value));
const count = (value: unknown, fallback: number, least = 0) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= least ? n : fallback;
};
const toQuarter = (minutes: number) => Math.ceil(minutes / 15) * 15;

/** "2 h", "1 h 30", "45 min". */
export function lengthLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m}` : ""}` : `${m} min`;
}

export async function readStudio(data: DataApi): Promise<Studio> {
  const [studios, ruleRows, serviceRows, hourRows, offRows] = await Promise.all(
    ["studio", "booking-rules", "services", "hours", "time-off"].map((name) => data.list(name).catch(() => [])),
  );
  const info = Object.fromEntries(
    Object.entries(studios?.[0] ?? {}).map(([k, v]) => [
      k,
      typeof v === "string" && k !== "about" ? decodeEntities(v) : v,
    ]),
  );
  const r = ruleRows?.[0] ?? {};
  const zone = text(r.zone);
  const rules: Rules = {
    zone: zone && knownZone(zone) ? zone : "UTC",
    zoneName: text(r.zone_name) || zone || "UTC",
    step: Math.max(15, toQuarter(count(r.step, 15, 1))),
    notice: count(r.notice, 18),
    weeks: Math.max(1, Math.round(count(r.weeks, 6, 1))),
    cutoff: count(r.cutoff, 12),
    policy: text(r.policy),
  };
  const services = (serviceRows ?? [])
    .map((s): Service => {
      const minutes = Math.max(15, toQuarter(count(s.minutes, 60, 1)));
      return {
        id: text(s.id),
        name: text(s.name),
        summary: text(s.summary),
        minutes,
        buffer: toQuarter(count(s.buffer, 0)),
        price: text(s.price),
        bring: typeof s.bring === "string" ? s.bring.trim() : "",
        length: lengthLabel(minutes),
      };
    })
    .filter((s) => s.id && s.name);
  const hours = new Map<string, Span[]>();
  for (const h of hourRows ?? []) {
    const day = text(h.day).toLowerCase();
    const opens = minutesOf(h.opens);
    const closes = minutesOf(h.closes);
    if (!day || opens === undefined || closes === undefined || closes <= opens) continue;
    hours.set(day, [...(hours.get(day) ?? []), { opens: toQuarter(opens), closes: Math.floor(closes / 15) * 15 }]);
  }
  for (const spans of hours.values()) spans.sort((a, b) => a.opens - b.opens);
  const off = (offRows ?? [])
    .map((o) => ({ from: dayOf(o.from) ?? "", to: dayOf(o.to) ?? dayOf(o.from) ?? "", note: text(o.note) }))
    .filter((o) => o.from && o.to >= o.from);
  const person = text(info.person);
  return {
    info,
    first: person.split(/\s+/)[0] || text(info.name) || "us",
    address: [text(info.street), text(info.city)].filter(Boolean).join(", "),
    rules,
    services,
    hours,
    off,
  };
}
