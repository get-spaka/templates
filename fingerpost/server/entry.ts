// One entry of the directory, a stand or an approved proposal, with its status,
// its week and its season: {% load entry id: record.id %} on a stand's page,
// {% load entry id: params.id %} on /stand, and on /add?corrects=<id> to fill
// the form with what it says now. Nothing for an id it does not list (a
// proposal waiting for review, a correction, a typo).

import { detailOf, directoryOf, entriesAt, localNow, momentOf } from "./lib/listing.ts";
import type { Context } from "./lib/types.ts";

export const cache = "1m";

export async function load(args: { id?: string; at?: string }, { data }: Context) {
  const id = String(args.id ?? "").trim();
  if (!id) return undefined;
  const directory = await directoryOf(data);
  const now = localNow(momentOf(args.at), directory);
  const entry = (await entriesAt(data, directory, now)).find((e) => e.id === id);
  return entry ? detailOf(entry, now) : undefined;
}
