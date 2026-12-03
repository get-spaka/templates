// A stand proposed, or a correction of one (the Add a stand page's form, posted
// to /_server/propose). It is added to Proposals as the form would add it,
// waiting for the maker's review, then two e-mails go through
// @get-spaka/email: to the maker, what was sent; to the proposer, thanks.
// The form posts here rather than to /_data/proposals so that the e-mails can
// go: a collected form sends none (Q639). With no e-mail service set up, the
// e-mails do not go and the proposal is kept all the same. Its answer is
// fragments/proposed.liquid. The default limit holds: five sends in ten
// minutes per visitor.

import { send } from "@get-spaka/email";
import { directoryOf } from "./lib/listing.ts";
import type { Context } from "./lib/types.ts";

export const answer = "proposed";

const LISTS = ["what", "how", "days", "pay"];
const TEXTS = [
  "name",
  "town",
  "opens",
  "closes",
  "season_from",
  "season_to",
  "address",
  "phone",
  "website",
  "about",
  "proposer",
  "email",
  "changed",
];

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
const many = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value : value ? [value] : []).map((v) => v.trim()).filter(Boolean);

export async function action(fields: Record<string, string | string[]>, { data, env }: Context) {
  const name = one(fields.name);
  if (!name) return { problems: ["Write the stand's name."] };
  const record: Record<string, unknown> = {};
  for (const field of TEXTS) {
    const value = one(fields[field]);
    if (value) record[field] = value;
  }
  for (const field of LISTS) {
    const values = many(fields[field]);
    if (values.length) record[field] = values;
  }
  if (record.website && !/^https?:\/\//i.test(String(record.website))) record.website = `https://${record.website}`;

  // A correction names the stand it corrects: one the directory lists, or nothing.
  const corrects = one(fields.corrects);
  let corrected: string | undefined;
  if (corrects) {
    const listed = [...(await data.list("stands")), ...(await data.list("proposals").catch(() => []))];
    const stand = listed.find((r) => String(r.id) === corrects && !String(r.corrects ?? "").trim());
    if (stand) {
      record.corrects = corrects;
      corrected = String(stand.name ?? corrects);
    }
  }

  const added = await data.add("proposals", record);
  if ("problems" in added) return { problems: added.problems };

  const directory = await directoryOf(data);
  const keeper = directory.keeper_first || "We";
  const lines = [
    corrected
      ? `A correction of ${corrected}${name !== corrected ? `, now called ${name}` : ""}.`
      : `A new stand: ${name}.`,
    "",
    ...[...TEXTS, ...LISTS]
      .filter((f) => record[f] !== undefined && !["proposer", "email"].includes(f))
      .map(
        (f) => `${f.replace("_", " ")}: ${Array.isArray(record[f]) ? (record[f] as string[]).join(", ") : record[f]}`,
      ),
    "",
    `Sent by ${record.proposer ?? "someone who left no name"}${record.email ? ` (${record.email})` : ""}.`,
    "",
    "It's waiting in the Content tab, under Proposals.",
  ];
  let emailed = false;
  if (directory.email)
    await send(
      {
        to: directory.email,
        subject: corrected ? `A correction for ${corrected}` : `A stand proposed: ${name}`,
        text: lines.join("\n"),
        ...(record.email ? { replyTo: String(record.email) } : {}),
      },
      env,
    ).catch(() => undefined);
  if (record.email) {
    const sent = await send(
      {
        to: String(record.email),
        subject: corrected ? `Thanks for the correction to ${corrected}` : `Thanks for adding ${name}`,
        text: [
          corrected
            ? `Thanks for the correction to ${corrected}. ${keeper} checks it and changes the listing, usually within a week.`
            : `Thanks for adding ${name}. ${keeper} checks every listing before it shows, usually within a week.`,
          "",
          `${directory.keeper_first || directory.name}, ${directory.name}`,
        ].join("\n"),
      },
      env,
    ).catch(() => undefined);
    emailed = !!(sent as { sent?: boolean } | undefined)?.sent;
  }
  return { name, keeper, correction: !!corrected, corrected: corrected ?? "", emailed };
}
