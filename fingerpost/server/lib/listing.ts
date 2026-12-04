// The directory's entries: the maker's stands (data/stands) and the
// proposals the maker approved that correct nothing (a correction is the
// maker's to read and apply, never a listing of its own), each with its
// status at a moment. What a proposer wrote about themself (their name, their
// e-mail) never leaves this file.

import {
  type Hours,
  type Local,
  localAt,
  MONTH_NAMES,
  openThisWeekend,
  readHours,
  type Status,
  seasonOf,
  statusAt,
  weekOf,
} from "./hours.ts";
import type { DataApi } from "./types.ts";

export type Directory = {
  name: string;
  keeper_first: string;
  email: string;
  zone: string;
  latitude: number;
  longitude: number;
};

export type Entry = Record<string, unknown> & {
  id: string;
  kind: "stand" | "proposal";
  href: string;
  name: string;
  town: string;
  what: string[];
  how: string[];
  pay: string[];
  status: Status;
  weekend: boolean;
  snap: boolean;
  latitude?: number;
  longitude?: number;
  /** Miles from the directory's center, as the crow flies; none without coordinates. */
  distance?: number;
  photo?: string;
  hours?: Hours;
};

// Only these fields of an approved proposal are shown.
const SHOWN = [
  "name",
  "town",
  "what",
  "how",
  "days",
  "opens",
  "closes",
  "season_from",
  "season_to",
  "pay",
  "address",
  "phone",
  "website",
  "about",
  "checked",
  "latitude",
  "longitude",
  "submitted",
];

const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String).filter(Boolean) : typeof value === "string" && value ? [value] : [];
const number = (value: unknown) =>
  value === "" || value === null || value === undefined || !Number.isFinite(Number(value)) ? undefined : Number(value);

/** "pick your own" → "pick-your-own": a value as the address holds it. */
export const slug = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A value as a chip says it: "pick your own" → "Pick your own", "CSA" stays. */
export const label = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Text without accents or case, for matching. */
export const plain = (value: unknown) =>
  String(value ?? "")
    .replace(/<[^>]+>/g, " ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

export async function directoryOf(data: DataApi): Promise<Directory> {
  const record = (await data.list("directory"))[0] ?? {};
  return {
    name: String(record.name ?? ""),
    keeper_first: String(record.keeper_first ?? record.keeper ?? ""),
    email: String(record.email ?? ""),
    zone: String(record.zone || "UTC"),
    latitude: number(record.latitude) ?? 0,
    longitude: number(record.longitude) ?? 0,
  };
}

/** Miles between two places, as the crow flies (the haversine formula). For kilometers, use 6371 for the Earth's radius. */
export function milesBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** The moment asked for (`at`, an instant, for checks and shared links), or now. */
export function momentOf(at: unknown): Date {
  const asked = typeof at === "string" && at ? new Date(at) : undefined;
  return asked && !Number.isNaN(asked.getTime()) ? asked : new Date();
}

/** Every entry, each with its status at `now`. */
export async function entriesAt(data: DataApi, directory: Directory, now: Local): Promise<Entry[]> {
  const [stands, proposals] = await Promise.all([
    data.list("stands"),
    data.list("proposals").catch(() => [] as Record<string, unknown>[]),
  ]);
  const entries: Entry[] = [];
  for (const record of stands) entries.push(entryOf(record, "stand", directory, now));
  for (const record of proposals) {
    if (String(record.corrects ?? "").trim()) continue;
    const shown: Record<string, unknown> = { id: record.id };
    for (const field of SHOWN) if (record[field] !== undefined) shown[field] = record[field];
    entries.push(entryOf(shown, "proposal", directory, now));
  }
  return entries;
}

function entryOf(record: Record<string, unknown>, kind: Entry["kind"], directory: Directory, now: Local): Entry {
  const id = String(record.id);
  const hours = readHours(record, directory);
  const pay = list(record.pay);
  const photos = list(record.photos);
  const checked = typeof record.checked === "string" && record.checked ? record.checked : undefined;
  const latitude = number(record.latitude);
  const longitude = number(record.longitude);
  const distance =
    latitude !== undefined && longitude !== undefined && (directory.latitude || directory.longitude)
      ? Math.round(milesBetween(directory, { latitude, longitude }) * 10) / 10
      : undefined;
  return {
    ...record,
    id,
    kind,
    href: kind === "stand" ? `/stands/${id}` : `/stand?id=${encodeURIComponent(id)}`,
    name: String(record.name ?? ""),
    town: String(record.town ?? ""),
    what: list(record.what),
    how: list(record.how),
    pay,
    status: statusAt(hours, now, directory.zone),
    weekend: openThisWeekend(hours, now, directory.zone),
    snap: pay.some((p) => /snap|ebt/i.test(p)),
    latitude,
    longitude,
    ...(distance !== undefined ? { distance, miles: distance.toFixed(1) } : {}),
    ...(photos[0] ? { photo: photos[0] } : {}),
    ...(checked ? { checked_month: MONTH_NAMES[Number(checked.slice(5, 7)) - 1] ?? "" } : {}),
    hours,
  };
}

/** An entry with what its page shows besides: its week and its season. */
export function detailOf(entry: Entry, now: Local) {
  const { hours, ...shown } = entry;
  return {
    ...shown,
    week: weekOf(hours, now),
    season: seasonOf(hours, now),
    all_year: !!hours && hours.from === undefined,
    season_from: hours?.from ? MONTH_NAMES[hours.from - 1] : "",
    season_to: hours?.to ? MONTH_NAMES[hours.to - 1] : "",
  };
}

export const localNow = (moment: Date, directory: Directory) => localAt(moment, directory.zone);
