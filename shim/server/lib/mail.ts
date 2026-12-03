// The five e-mails, in the studio's voice: plain text, with the same in simple
// HTML. They go through @get-spaka/email; with no service set up nothing is
// sent and the pages carry what the e-mails would (the private link). In
// Spaka's preview each is kept and shown in the Content tab, never sent.
import { type Env, send } from "@get-spaka/email";
import { plainText } from "./html.ts";
import type { Service, Studio } from "./studio.ts";

/** What an e-mail says of one appointment. */
export type About = {
  name: string;
  email: string;
  phone?: string;
  note?: string;
  service: Service;
  /** "Tuesday, December 8 at 10:00". */
  when: string;
  /** The private link and the calendar file, as full addresses. */
  link: string;
  calendar: string;
  /** "22:00 on Monday, December 7". */
  cutoff: string;
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The list of what to bring, from its HTML, as plain lines. */
const plain = (html: string) =>
  plainText(html)
    .split("\n")
    .map((line) => `- ${line.replace(/^- /, "")}`)
    .join("\n");

type Block = string | { link: string; label: string } | { struck: string } | { list: string };

function compose(blocks: Block[]): { text: string; html: string } {
  const text = blocks
    .map((b) =>
      typeof b === "string" ? b : "link" in b ? `${b.label}: ${b.link}` : "struck" in b ? `Was: ${b.struck}` : b.list,
    )
    .join("\n\n");
  const html = blocks
    .map((b) =>
      typeof b === "string"
        ? `<p>${escapeHtml(b).replace(/\n/g, "<br>")}</p>`
        : "link" in b
          ? `<p><a href="${escapeHtml(b.link)}">${escapeHtml(b.label)}</a></p>`
          : "struck" in b
            ? `<p><s>${escapeHtml(b.struck)}</s></p>`
            : `<ul>${b.list
                .split("\n")
                .map((l) => `<li>${escapeHtml(l.replace(/^- /, ""))}</li>`)
                .join("")}</ul>`,
    )
    .join("\n");
  return { text, html };
}

const place = (studio: Studio) => [String(studio.info.name ?? ""), studio.address].filter(Boolean).join(", ");
const first = (name: string) => name.trim().split(/\s+/)[0] || name;
const what = (a: About) => `${a.service.name}, ${a.when}`;

/** Sends, and says whether the e-mail left or was kept by the preview. */
async function mail(env: Env, to: string, subject: string, blocks: Block[], replyTo?: string): Promise<boolean> {
  if (!to) return false;
  try {
    const sent = await send({ to, subject, ...compose(blocks), replyTo }, env);
    return sent.sent || ("kept" in sent && sent.kept);
  } catch {
    return false;
  }
}

/** The rider's confirmation. */
export function confirmation(env: Env, studio: Studio, a: About): Promise<boolean> {
  return mail(
    env,
    a.email,
    `Your ${a.service.name.toLowerCase()}, ${a.when}`,
    [
      `Hi ${first(a.name)},`,
      `You're booked with ${studio.first}: ${what(a)}${a.service.price ? `, ${a.service.price}` : ""}.`,
      `Where: ${place(studio)}.`,
      ...(a.service.bring ? ["What to bring:", { list: plain(a.service.bring) }] : []),
      { link: a.link, label: "Your appointment: see, move or cancel it" },
      { link: a.calendar, label: "Add it to my calendar" },
      `You can move or cancel it with that link until ${a.cutoff}. After that, call ${studio.first} at ${String(studio.info.phone ?? "")}.`,
      `See you then,\n${String(studio.info.person ?? studio.first)}`,
    ],
    String(studio.info.email ?? "") || undefined,
  );
}

/** The studio's notice of a new booking. */
export function notice(env: Env, studio: Studio, a: About): Promise<boolean> {
  return mail(
    env,
    String(studio.info.email ?? ""),
    `New booking: ${a.name}, ${a.when}`,
    [
      `${a.name} booked a ${a.service.name.toLowerCase()}: ${a.when}.`,
      [`E-mail: ${a.email}`, a.phone ? `Phone: ${a.phone}` : ""].filter(Boolean).join("\n"),
      ...(a.note ? [`Their note:\n${a.note}`] : []),
      "It's in the Content tab, under Appointments.",
    ],
    a.email,
  );
}

/** The reminder, the day before. */
export function reminder(env: Env, studio: Studio, a: About, canChange: boolean): Promise<boolean> {
  return mail(
    env,
    a.email,
    `Tomorrow: your ${a.service.name.toLowerCase()} at ${a.when.split(" at ")[1]}`,
    [
      `Hi ${first(a.name)},`,
      `A reminder: ${what(a)}, at ${place(studio)}.`,
      ...(a.service.bring ? ["What to bring:", { list: plain(a.service.bring) }] : []),
      canChange
        ? `You can still move or cancel until ${a.cutoff}.`
        : `To move or cancel now, call ${studio.first} at ${String(studio.info.phone ?? "")}.`,
      { link: a.link, label: "Your appointment" },
      `See you tomorrow,\n${String(studio.info.person ?? studio.first)}`,
    ],
    String(studio.info.email ?? "") || undefined,
  );
}

/** Moved: to the rider and to the studio, the old time struck. */
export async function moved(env: Env, studio: Studio, a: About, was: string): Promise<boolean> {
  const rider = await mail(
    env,
    a.email,
    `Moved: your ${a.service.name.toLowerCase()} is now ${a.when}`,
    [
      `Hi ${first(a.name)},`,
      `Your ${a.service.name.toLowerCase()} is moved.`,
      { struck: was },
      `Now: ${a.when}.`,
      { link: a.link, label: "Your appointment" },
      { link: a.calendar, label: "Add the new time to my calendar" },
      `You can still move or cancel it until ${a.cutoff}.`,
    ],
    String(studio.info.email ?? "") || undefined,
  );
  await mail(
    env,
    String(studio.info.email ?? ""),
    `Moved: ${a.name}, now ${a.when}`,
    [`${a.name} moved their ${a.service.name.toLowerCase()}.`, { struck: was }, `Now: ${a.when}.`],
    a.email,
  );
  return rider;
}

/** Canceled: to the rider and to the studio. */
export async function canceled(env: Env, studio: Studio, a: About, again: string): Promise<boolean> {
  const rider = await mail(
    env,
    a.email,
    `Canceled: your ${a.service.name.toLowerCase()}, ${a.when}`,
    [
      `Hi ${first(a.name)},`,
      `Your ${what(a)} is canceled. Nothing to pay.`,
      { link: again, label: "Book another time" },
    ],
    String(studio.info.email ?? "") || undefined,
  );
  await mail(
    env,
    String(studio.info.email ?? ""),
    `Canceled: ${a.name}, ${a.when}`,
    [`${a.name} canceled their ${a.service.name.toLowerCase()}: ${a.when}. The time is free again.`],
    a.email,
  );
  return rider;
}
