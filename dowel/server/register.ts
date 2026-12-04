// A registration (a session page's form, posted to /_server/register): a
// place of the chosen kind is taken in SQL, in one statement that never goes
// past the kind's places nor ahead of anyone waiting; when none is left, the
// same form puts the visitor on the kind's waiting list. Either way the
// registration is a record of Registrations, which the organizer reads in
// the Content tab, with its status and code; a private link is drawn, and
// the e-mails go (kept in the preview). Its answer is fragments/registered.liquid.

import { fill, giveBack, join, rankOf, take } from "./lib/line.ts";
import { addresses, newCode, newLink } from "./lib/links.ts";
import * as mail from "./lib/mail.ts";
import { addStacks } from "./lib/people.ts";
import { tellMovedUp } from "./lib/registrations.ts";
import { snapshot } from "./lib/sessions.ts";
import { ordinal } from "./lib/time.ts";
import { type Context, one } from "./lib/types.ts";

export const answer = "registered";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function action(fields: Record<string, string | string[]>, context: Context) {
  const now = new Date();
  const sessionId = one(fields.session);
  const kindId = one(fields.kind);
  const name = one(fields.name).replace(/\s+/g, " ");
  const email = one(fields.email);
  const said = one(fields[`answer-${kindId}`]) || one(fields.answer);

  const { event, sessions } = await snapshot(context, now);
  const session = sessions.find((s) => s.id === sessionId);
  if (!session) return { problems: ["That session isn't on the list any more: choose another one."] };
  if (session.started) return { problems: [`${session.date_label} has started: see you at the next one.`] };
  if (session.closed) return { problems: [`Registrations for ${session.date_label} are closed.`] };
  if (session.frozen)
    return {
      problems: [
        session.left
          ? `Registrations closed at ${session.closes_label}. ${session.left === 1 ? "A place is" : `${session.left} places are`} free: come by.`
          : `Registrations closed at ${session.closes_label}.`,
      ],
    };
  const kind = session.kinds.find((k) => k.id === kindId);
  const problems: string[] = [];
  if (!kind) problems.push("Choose a kind of place.");
  if (!name) problems.push("Write your name.");
  if (!EMAIL.test(email)) problems.push("Write your e-mail address, so that we can send you your code.");
  if (kind && !said) problems.push(kind.question ? `Tell us: ${kind.question}` : "Tell us a word about it.");
  if (!kind || problems.length) return { problems };

  // Places the organizer added go first to those already waiting.
  const before = await fill(context, session.id, kind.id);
  const got = await take(context.sql, session.id, kind.id);
  const code = await newCode(context.data, event.code_prefix);
  const added = await context.data.add("registrations", {
    name,
    email,
    kind: kind.id,
    session: session.id,
    answer: said,
    status: got ? "registered" : "waiting",
    code,
  });
  if ("problems" in added) {
    if (got) await giveBack(context.sql, session.id, kind.id);
    return { problems: added.problems };
  }
  const origin = context.request ? new URL(context.request.url).origin : undefined;
  const token = await newLink(context.sql, added.id, origin, now);
  let registered = got;
  let after: string[] = [];
  if (!got) {
    await join(context.sql, added.id, session.id, kind.id, now);
    // A place freed while this one joined the list goes to the first in line: maybe this one.
    after = await fill(context, session.id, kind.id);
    registered = after.includes(added.id);
  }

  const fresh = (await snapshot(context, now)).sessions.find((s) => s.id === session.id) ?? session;
  const freshKind = fresh.kinds.find((k) => k.id === kind.id) ?? kind;
  // The stack with the visitor's initials first when they got a place: "You, Dana and 22 others".
  await addStacks(context.data, [fresh], registered ? { id: added.id, name } : undefined);
  const person = { name, email, code, answer: said };
  const link = addresses(origin, token);
  const rank = registered ? undefined : await rankOf(context.sql, added.id);
  if (registered) await mail.registered(context.env, event, fresh, freshKind, person, link);
  else await mail.waiting(context.env, event, fresh, freshKind, person, rank ?? 1, link);
  const others = [...before, ...after].filter((id) => id !== added.id);
  const moved = await tellMovedUp(context, others, event, fresh, freshKind);
  await mail.notice(context.env, event, fresh, registered ? "registered" : "waiting", person, freshKind, link, moved);

  return {
    status: registered ? "registered" : "waiting",
    name,
    first_name: name.split(" ")[0],
    code,
    link: link.link,
    calendar: link.calendar,
    session: {
      id: fresh.id,
      url: fresh.url,
      title: fresh.title,
      date_label: fresh.date_label,
      short_label: fresh.short_label,
      weekday: fresh.weekday,
      month: fresh.month,
      day: fresh.day,
      hours: fresh.hours,
      closes_label: fresh.closes_label,
    },
    kind: {
      id: freshKind.id,
      label: freshKind.label,
      total: freshKind.total,
      taken: freshKind.taken,
      left: freshKind.left,
      waiting: freshKind.waiting,
      full: freshKind.full,
      last: freshKind.last,
      stack: freshKind.stack,
    },
    rank: rank ?? 0,
    rank_label: rank ? ordinal(rank) : "",
  };
}
