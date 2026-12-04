// Dowel's signature, the people stacked beside a kind's count: the initials
// of those registered, overlapping, and "Dana, Lena and 21 others". Only a
// first name and initials ever leave the server, never a surname or an
// e-mail: the patrons stay private. The places taken count everyone, the
// seeds' examples too, so the faces are those with a record and the rest are
// "others".

import type { SessionState } from "./sessions.ts";
import type { DataApi } from "./types.ts";

export type Face = { initials: string; first_name: string; you: boolean };
export type Stack = { faces: Face[]; more: number; label: string };

/** How many faces show before "+21". */
const FACES = 3;

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

const others = (n: number) => (n === 1 ? "1 other" : `${n} others`);

/**
 * The stack for a kind: its registered people's names in the order they
 * registered, how many places are taken, and the visitor's own name when the
 * stack answers their registration ("You, Dana and 22 others").
 */
export function stackOf(names: string[], taken: number, you?: string): Stack {
  const people: Face[] = names.map((name) => ({ initials: initialsOf(name), first_name: firstName(name), you: false }));
  if (you !== undefined) people.unshift({ initials: initialsOf(you), first_name: "You", you: true });
  const count = Math.max(taken, people.length);
  const faces = people.slice(0, FACES);
  const named = people.slice(0, 2).map((p) => p.first_name);
  const rest = count - named.length;
  let label: string;
  if (count === 0) label = "No one yet: be the first.";
  else if (!named.length) label = count === 1 ? "1 person registered" : `${count} people registered`;
  else if (!rest) label = named.join(" and ");
  else label = `${named.join(", ")} and ${others(rest)}`;
  return { faces, more: count - faces.length, label };
}

const counted = (status: unknown) => status === "registered" || status === "came" || status == null || status === "";

/** Gives each kind of these sessions its `stack`, from the records of Registrations. */
export async function addStacks(
  data: DataApi,
  sessions: (SessionState | null | undefined)[],
  you?: { id: string; name: string },
) {
  const wanted = sessions.filter((s): s is SessionState => !!s);
  if (!wanted.length) return;
  const records = (await data.list("registrations"))
    .filter((r) => counted(r.status))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const session of wanted)
    for (const kind of session.kinds) {
      const mine = records.filter((r) => r.session === session.id && r.kind === kind.id);
      const isYou = you && mine.some((r) => String(r.id) === you.id);
      const names = mine.filter((r) => !you || String(r.id) !== you.id).map((r) => String(r.name ?? ""));
      kind.stack = stackOf(names, kind.taken, isYou ? you.name : undefined);
    }
}
