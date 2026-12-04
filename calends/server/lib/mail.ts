// The e-mails, through Spaka's e-mail plugin: kept and shown in the preview,
// never sent there (Q642); sent once the club connects Resend or Postmark.
// Without a key nothing leaves, and the page has said all of it.

import { send } from "@get-spaka/email";
import type { Club, DateView, Poll } from "./poll.ts";

type Env = Record<string, string | undefined>;

const lines = (...parts: (string | false | undefined)[]) =>
  parts.filter((p) => p !== false && p !== undefined).join("\n");

/** Sends, whatever the service answers: an e-mail that cannot leave never stops an answer. True when sent or kept. */
async function deliver(env: Env, to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!to) return false;
  try {
    const sent = await send({ to, subject, text, ...(replyTo ? { replyTo } : {}) }, env);
    return sent.sent || "kept" in sent;
  } catch {
    return false;
  }
}

const signed = (club: Club) => [club.host, club.name].filter(Boolean).join(", ");

/** After answering, with an e-mail: the private link. */
export function yourLink(
  env: Env,
  club: Club,
  poll: Poll,
  closes: string,
  person: { name: string; email: string },
  link: string,
) {
  return deliver(
    env,
    person.email,
    `Your answer: ${poll.title}${poll.book ? `, ${poll.book}` : ""}`,
    lines(
      `Thanks, ${person.name}. Here's your link to change your answer before ${closes}:`,
      link,
      "",
      "Once the date is chosen, we'll write to you once to tell you, then delete your e-mail.",
      "",
      signed(club),
    ),
    club.email,
  );
}

/** Once the date is chosen: the date, the place, the calendar file. */
export function theDate(
  env: Env,
  club: Club,
  poll: Poll,
  date: DateView,
  person: { name: string; email: string },
  links: { page: string; calendar: string },
) {
  const place = [poll.place || club.place, poll.place && poll.place !== club.place ? "" : club.address]
    .filter(Boolean)
    .join(", ");
  return deliver(
    env,
    person.email,
    `${poll.title}: ${date.label} at ${date.time_label}`,
    lines(
      `Hi ${person.name},`,
      "",
      `We're meeting ${date.label} at ${date.time_label} at ${place}.`,
      poll.book && `We're reading ${poll.book}.`,
      "",
      `Add it to your calendar: ${links.calendar}`,
      `The poll: ${links.page}`,
      "",
      "This is the only e-mail we send about it: your address is now deleted.",
      "",
      signed(club),
    ),
    club.email,
  );
}
