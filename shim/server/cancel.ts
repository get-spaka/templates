// Canceling from the private link (/_server/cancel): refused past the cutoff,
// read from the time it holds; otherwise its quarters are let go, its record
// marked canceled (data.set), and both the rider and the studio told. Its
// answer is fragments/canceled.liquid.
import { one } from "./lib/answers.ts";
import { canceled } from "./lib/mail.ts";
import { describe, find, pastCutoff, tooLate, unknownLink } from "./lib/state.ts";
import { readStudio } from "./lib/studio.ts";
import type { Context, Fields } from "./lib/types.ts";

export const answer = "canceled";

export async function action(fields: Fields, { data, sql, env, request }: Context) {
  const studio = await readStudio(data);
  const token = one(fields.t);
  if (await pastCutoff(sql, studio, token)) return { problems: [tooLate(studio)] };
  const found = await find(sql, data, studio, token);
  if (found.state === "unknown") return { problems: [unknownLink(studio)] };
  if (found.state === "canceled") return { problems: ["This appointment is canceled already."] };
  if (found.state !== "open") return { problems: [tooLate(studio)] };

  await sql.run("DELETE FROM holds WHERE appointment = ?", found.id);
  await data.set("appointments", found.id, { status: "canceled" });

  const origin = request ? new URL(request.url).origin : found.origin;
  const { page, mail } = describe(studio, found, origin);
  const again = `${origin}/book/${found.service.id}`;
  const mailed = await canceled(env, studio, mail, again);
  return { ...page, canceled: true, again: `/book/${found.service.id}`, mailed };
}
