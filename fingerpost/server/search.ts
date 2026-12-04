// The directory's search, for the home page and fragments/directory.liquid,
// which htmx asks for as the visitor types and taps:
//   {% load search q: params.q, what: params.what, how: params.how, when: params.when, snap: params.snap, toggle: params.toggle, at: params.at %}
// The stands and the approved proposals, matched by the words typed (in the
// name, town, what, how and about) and by the chips: within a group any
// chip, across groups every group; the best match first, then the nearest. Each with its status now, in the
// directory's zone. Gives the count, the chips with the ones on, the address
// that opens the same results, and for an empty result what is near: the
// same with one chip less.
//
// The chips of What and How are the values the entries use, the most used
// first: change the stands' choices and the chips follow.

import { directoryOf, type Entry, entriesAt, label, localNow, momentOf, plain, slug } from "./lib/listing.ts";
import type { Context } from "./lib/types.ts";

export const cache = "1m";

type Args = {
  q?: string;
  what?: string;
  how?: string;
  when?: string;
  snap?: string;
  /** "what:eggs": a chip tapped, turned on or off. */
  toggle?: string;
  /** An instant to see the directory at, instead of now. */
  at?: string;
};

type State = { q: string; what: string[]; how: string[]; when: string[]; snap: boolean };

const WHEN = ["now", "weekend"];
const GROUPS = ["what", "how", "when"] as const;

const values = (text: unknown) =>
  String(text ?? "")
    .split(",")
    .map((v) => slug(v))
    .filter(Boolean);

/** The address that opens these results: "?q=eggs&how=honor-box&when=now", or "" for everything. */
export function addressOf(state: State): string {
  const params: string[] = [];
  if (state.q) params.push(`q=${encodeURIComponent(state.q)}`);
  for (const group of GROUPS)
    if (state[group].length) params.push(`${group}=${state[group].map(encodeURIComponent).join(",")}`);
  if (state.snap) params.push("snap=1");
  return params.length ? `?${params.join("&")}` : "";
}

function score(entry: Entry, words: string[]): number {
  if (!words.length) return 1;
  const name = plain(entry.name);
  const kinds = plain([...entry.what, ...entry.how].join(" "));
  const town = plain(entry.town);
  const about = plain(entry.about);
  let total = 0;
  for (const word of words) {
    const best = new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(name)
      ? 5
      : name.includes(word)
        ? 4
        : kinds.includes(word)
          ? 3
          : town.includes(word)
            ? 2
            : about.includes(word)
              ? 1
              : 0;
    if (!best) return 0;
    total += best;
  }
  return total;
}

function matches(entry: Entry, state: State): boolean {
  const what = entry.what.map(slug);
  const how = entry.how.map(slug);
  if (state.what.length && !state.what.some((v) => what.includes(v))) return false;
  if (state.how.length && !state.how.some((v) => how.includes(v))) return false;
  if (
    state.when.length &&
    !state.when.some((v) => (v === "now" ? entry.status.open : v === "weekend" ? entry.weekend : false))
  )
    return false;
  if (state.snap && !entry.snap) return false;
  return true;
}

function find(entries: Entry[], state: State) {
  const words = plain(state.q)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return entries
    .map((entry) => ({ entry, score: score(entry, words) }))
    .filter(({ entry, score }) => score > 0 && matches(entry, state))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.entry.distance ?? Number.POSITIVE_INFINITY) - (b.entry.distance ?? Number.POSITIVE_INFINITY) ||
        a.entry.name.localeCompare(b.entry.name),
    )
    .map(({ entry }) => entry);
}

/** What and How: each value the entries use, the most used first. */
function chipsOf(entries: Entry[], field: "what" | "how", on: string[]) {
  const counts = new Map<string, { value: string; label: string; n: number }>();
  for (const entry of entries)
    for (const value of entry[field]) {
      const key = slug(value);
      const known = counts.get(key) ?? { value: key, label: label(value), n: 0 };
      known.n++;
      counts.set(key, known);
    }
  return [...counts.values()]
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
    .map(({ value, label }) => ({ value, label, on: on.includes(value) }));
}

export async function load(args: Args, { data }: Context) {
  const directory = await directoryOf(data);
  const now = localNow(momentOf(args.at), directory);
  const entries = await entriesAt(data, directory, now);
  const known = {
    what: new Set(entries.flatMap((e) => e.what.map(slug))),
    how: new Set(entries.flatMap((e) => e.how.map(slug))),
    when: new Set(WHEN),
  };
  const state: State = {
    q: String(args.q ?? "")
      .trim()
      .slice(0, 80),
    what: values(args.what).filter((v) => known.what.has(v)),
    how: values(args.how).filter((v) => known.how.has(v)),
    when: values(args.when).filter((v) => known.when.has(v)),
    snap: /^(1|true|on|yes)$/i.test(String(args.snap ?? "")),
  };
  const [group, value] = String(args.toggle ?? "").split(":");
  if (group === "snap") state.snap = !state.snap;
  else if ((group === "what" || group === "how" || group === "when") && value && known[group].has(slug(value))) {
    const v = slug(value);
    state[group] = state[group].includes(v) ? state[group].filter((x) => x !== v) : [...state[group], v];
  }

  const found = find(entries, state);
  const filtered = !!(state.q || state.what.length || state.how.length || state.when.length || state.snap);

  // An empty result: the same search without one chip, the time first, then the words last.
  let near: { count: number; group: string; value: string; label: string; address: string } | undefined;
  if (!found.length && filtered) {
    const drops: { group: string; value: string; label: string; state: State }[] = [];
    for (const v of [...state.when].reverse())
      drops.push({ group: "when", value: v, label: v, state: { ...state, when: state.when.filter((x) => x !== v) } });
    if (state.snap) drops.push({ group: "snap", value: "1", label: "SNAP/EBT", state: { ...state, snap: false } });
    for (const group of ["how", "what"] as const)
      for (const v of [...state[group]].reverse()) {
        const chip = entries.flatMap((e) => e[group]).find((x) => slug(x) === v) ?? v;
        drops.push({
          group,
          value: v,
          label: label(chip),
          state: { ...state, [group]: state[group].filter((x) => x !== v) },
        });
      }
    if (state.q) drops.push({ group: "q", value: state.q, label: state.q, state: { ...state, q: "" } });
    for (const { state: without, ...drop } of drops) {
      const count = find(entries, without).length;
      if (count) {
        near = { count, ...drop, address: addressOf(without) };
        break;
      }
    }
  }

  return {
    q: state.q,
    address: addressOf(state),
    filtered,
    count: found.length,
    total: entries.length,
    open: found.filter((e) => e.status.open).length,
    stands: found.map(({ hours, ...entry }) => entry),
    chips: {
      what: chipsOf(entries, "what", state.what),
      how: chipsOf(entries, "how", state.how),
      when: WHEN.map((value) => ({ value, on: state.when.includes(value) })),
      snap: { on: state.snap, any: entries.some((e) => e.snap) },
    },
    // The chips on, for the form's hidden fields.
    on: {
      what: state.what.join(","),
      how: state.how.join(","),
      when: state.when.join(","),
      snap: state.snap ? "1" : "",
    },
    near,
    mapped: found.filter((e) => e.latitude !== undefined && e.longitude !== undefined).length,
  };
}
