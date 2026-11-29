// Today's sea at the beach (the Spot datasource), from Open-Meteo's marine and
// forecast APIs: the swell, the wind called offshore or onshore from the way
// the beach faces, the water and the tide, then the day's call for a first
// lesson. Pages ask for it with {% load conditions %}; a page reads well
// without it, as when Open-Meteo does not answer.
//
// Open-Meteo's free API, with no key, is for non-commercial use (Q562): a
// school takes its subscription and gives the key as the secret
// OPEN_METEO_KEY, which sends the calls to its commercial addresses. Its data
// is under CC BY 4.0: every page that shows it credits Open-Meteo.

import { dayLabel, timeLabel, zoned } from "./lib/time.ts";
import { type Spot, spotOf } from "./lib/timetable.ts";
import type { Context } from "./lib/types.ts";

export const cache = "30m";

const FEET = 3.28084;
const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

type Hourly = Record<string, (number | null)[]> & { time: string[] };

function key(env: Context["env"]): string | undefined {
  try {
    return env.OPEN_METEO_KEY || undefined;
  } catch {
    return undefined; // not given: the free API
  }
}

async function ask(host: string, path: string, params: Record<string, string>, apikey?: string) {
  const query = new URLSearchParams({ ...params, ...(apikey ? { apikey } : {}) });
  const response = await fetch(`https://${apikey ? `customer-${host}` : host}${path}?${query}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status} for ${host}${path}`);
  return (await response.json()) as { current: Record<string, number | string>; hourly: Hourly; daily: Hourly };
}

const compass = (degrees: number) => COMPASS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16]!;

/** Offshore when the wind blows from the land toward the sea. */
function windSide(from: number, facing: number): "offshore" | "onshore" | "cross-shore" {
  const land = (facing + 180) % 360; // where the land lies, seen from the water
  const apart = Math.abs(((((from - land) % 360) + 540) % 360) - 180);
  return apart <= 50 ? "offshore" : apart >= 130 ? "onshore" : "cross-shore";
}

/** How the face reads to a beginner, from its height in feet. */
function size(feet: number): string {
  if (feet < 1) return "Flat";
  if (feet < 2) return "Ankle to knee-high";
  if (feet < 3) return "Knee to waist-high";
  if (feet < 4.5) return "Waist to chest-high";
  if (feet < 6) return "Head-high";
  return "Overhead";
}

function surface(speed: number, side: string, metric: boolean): "Glassy" | "Clean" | "Bumpy" | "Choppy" {
  const mph = metric ? speed / 1.609 : speed;
  if (mph < 4) return "Glassy";
  if (side === "offshore" && mph < 15) return "Clean";
  if (mph < 8) return "Clean";
  if (side === "onshore" || mph >= 15) return "Choppy";
  return "Bumpy";
}

/** The waves' height as a range people say: "2–3 ft", "0.6–0.9 m". */
function range(meters: number, metric: boolean): string {
  if (metric) {
    const lo = Math.max(0.1, meters * 0.85);
    return `${lo.toFixed(1)}–${(meters * 1.15).toFixed(1)} m`;
  }
  const feet = meters * FEET;
  const lo = Math.max(0, Math.floor(feet * 0.85));
  const hi = Math.max(lo + 1, Math.round(feet * 1.15));
  return `${lo}–${hi} ft`;
}

function wetsuit(water: number, metric: boolean): string {
  const f = metric ? water * 1.8 + 32 : water;
  if (f < 55) return "A 4/3 with booties and a hood";
  if (f < 60) return "A 4/3, booties if your feet get cold";
  if (f < 66) return "A 3/2";
  if (f < 72) return "A spring suit";
  return "Boardshorts and a rash vest";
}

/** The day's call for a first lesson: a few words for the opening, a sentence for the rest. */
function call(feet: number, quality: string, spot: Spot) {
  const max = spot.units === "metric" ? (spot.first_lesson_max ?? 1.2) * FEET : (spot.first_lesson_max ?? 4);
  if (feet < 1) return { short: "Pop-up practice.", verdict: "Tiny. A good morning to learn the pop-up.", good: true };
  if (feet > max)
    return {
      short: "Too big for first-timers.",
      verdict: spot.shelter
        ? `Too big for first lessons. We move to ${spot.shelter}.`
        : "Too big for first lessons today.",
      good: false,
    };
  if (quality === "Choppy")
    return { short: "Lessons run.", verdict: "Lessons run. The whitewater is rough.", good: true };
  return { short: "Good for a first wave.", verdict: "Good for a first wave.", good: true };
}

/** The tide's curve over a day, as an SVG path in a 240 × 60 box, and its turns. */
function tide(times: string[], levels: (number | null)[], date: string, metric: boolean) {
  const today = times
    .map((t, i) => [t, levels[i]] as const)
    .filter(([t, v]) => t.startsWith(date) && typeof v === "number");
  if (today.length < 12) return undefined;
  const values = today.map(([, v]) => v as number);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const path = today
    .map(([t, v], i) => {
      const hour = Number(t.slice(11, 13)) + Number(t.slice(14, 16)) / 60;
      return `${i ? "L" : "M"}${((hour / 24) * 240).toFixed(1)} ${(54 - (((v as number) - lo) / span) * 48).toFixed(1)}`;
    })
    .join(" ");
  const turns: { kind: "High" | "Low"; time: string; height: string }[] = [];
  for (let i = 1; i < today.length - 1; i++) {
    const [t, v] = today[i]!;
    const before = today[i - 1]![1] as number;
    const after = today[i + 1]![1] as number;
    const value = v as number;
    if ((value > before && value >= after) || (value < before && value <= after))
      turns.push({
        kind: value > before ? "High" : "Low",
        time: timeLabel(t.slice(11, 16)),
        height: metric ? `${value.toFixed(1)} m` : `${(value * FEET).toFixed(1)} ft`,
      });
  }
  return { path, turns };
}

export async function load(_args: Record<string, unknown>, { env, data }: Context) {
  const spot = await spotOf(data);
  if (!spot || !Number.isFinite(Number(spot.latitude)) || !Number.isFinite(Number(spot.longitude))) return undefined;
  const metric = spot.units === "metric";
  const timezone = spot.timezone || "auto";
  const where = { latitude: String(spot.latitude), longitude: String(spot.longitude), timezone, forecast_days: "4" };
  const apikey = key(env);
  const [sea, air] = await Promise.all([
    ask(
      "marine-api.open-meteo.com",
      "/v1/marine",
      {
        ...where,
        current: "wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,sea_surface_temperature",
        hourly: "wave_height,wave_period,sea_level_height_msl",
        daily: "wave_height_max,wave_period_max,wave_direction_dominant",
        temperature_unit: metric ? "celsius" : "fahrenheit",
      },
      apikey,
    ),
    ask(
      "api.open-meteo.com",
      "/v1/forecast",
      {
        ...where,
        current: "wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m",
        hourly: "wind_speed_10m,wind_direction_10m",
        daily: "wind_speed_10m_max,wind_direction_10m_dominant",
        wind_speed_unit: metric ? "kmh" : "mph",
        temperature_unit: metric ? "celsius" : "fahrenheit",
      },
      apikey,
    ),
  ]);
  const height = Number(sea.current.wave_height);
  const period = Math.round(Number(sea.current.swell_wave_period ?? sea.current.wave_period));
  if (!Number.isFinite(height)) return undefined;
  const feet = height * FEET;
  const wind = Math.round(Number(air.current.wind_speed_10m));
  const windFrom = Number(air.current.wind_direction_10m);
  const side = windSide(windFrom, Number(spot.facing) || 270);
  const quality = surface(wind, side, metric);
  const { short, verdict, good } = call(feet, quality, spot);
  const speedUnit = metric ? "km/h" : "mph";
  const water = Math.round(Number(sea.current.sea_surface_temperature));
  const now = zoned(new Date(), spot.timezone || "UTC");

  const hours = sea.hourly.time
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.startsWith(now.date) && [6, 9, 12, 15, 18].includes(Number(t.slice(11, 13))))
    .map(({ t, i }) => {
      const h = Number(sea.hourly.wave_height[i]);
      const w = air.hourly.time.indexOf(t);
      const speed = Math.round(Number(air.hourly.wind_speed_10m[w]));
      const hourSide = windSide(Number(air.hourly.wind_direction_10m[w]), Number(spot.facing) || 270);
      return {
        time: timeLabel(t.slice(11, 16)),
        waves: range(h, metric),
        period: `${Math.round(Number(sea.hourly.wave_period[i]))} s`,
        wind: `${speed} ${speedUnit} ${hourSide}`,
        surface: surface(speed, hourSide, metric),
      };
    });

  const days = sea.daily.time.slice(1, 4).map((date, i) => {
    const h = Number(sea.daily.wave_height_max[i + 1]);
    const speed = Math.round(Number(air.daily.wind_speed_10m_max[i + 1]));
    const daySide = windSide(Number(air.daily.wind_direction_10m_dominant[i + 1]), Number(spot.facing) || 270);
    const dayQuality = surface(speed, daySide, metric);
    return {
      date,
      day: dayLabel(date),
      waves: range(h, metric),
      period: `${Math.round(Number(sea.daily.wave_period_max[i + 1]))} s`,
      wind: `${speed} ${speedUnit} ${daySide}`,
      surface: dayQuality,
      verdict: call(h * FEET, dayQuality, spot).verdict,
    };
  });

  return {
    beach: spot.beach,
    updated: timeLabel(String(sea.current.time).slice(11, 16)),
    size: size(feet),
    surface: quality,
    verdict,
    good,
    call: `${size(feet)}. ${quality}. ${short}`,
    waves: range(height, metric),
    period: `${period} s`,
    direction: compass(Number(sea.current.wave_direction)),
    wind: `${wind} ${speedUnit}`,
    wind_side: side,
    wind_from: compass(windFrom),
    gusts: `${Math.round(Number(air.current.wind_gusts_10m))} ${speedUnit}`,
    air: `${Math.round(Number(air.current.temperature_2m))}°${metric ? "C" : "F"}`,
    water: `${water}°${metric ? "C" : "F"}`,
    wetsuit: wetsuit(water, metric),
    tide: tide(sea.hourly.time, sea.hourly.sea_level_height_msl, now.date, metric),
    hours,
    days,
    // What swell.js draws: the line's height (0 to 1) and the seconds between its waves.
    swell: { height: Math.min(1, Math.max(0.12, feet / 8)).toFixed(2), period: Math.min(18, Math.max(5, period)) },
    commercial: !!apikey,
  };
}
