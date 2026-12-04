// The e-mails, through Spaka's e-mail plugin: kept and shown in the preview,
// never sent there (Q642); sent once the maker connects Resend or Postmark.
// Without a key nothing leaves, and the page has shown the private link.

import { send } from "@get-spaka/email";

type Env = Record<string, string | undefined>;
export type Library = { name: string; board: string; reader: string; email: string };
export type Sent = { title: string; details: string; name: string; email: string };

const lines = (...parts: (string | false | undefined)[]) =>
  parts.filter((p) => p !== false && p !== undefined).join("\n");

/** Sends, whatever the service answers: an e-mail that cannot leave never stops an idea. */
async function deliver(env: Env, to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!to) return false;
  try {
    const sent = await send({ to, subject, text, ...(replyTo ? { replyTo } : {}) }, env);
    return sent.sent || "kept" in sent;
  } catch {
    return false;
  }
}

/** To the library, for each idea: what was sent, and where to approve it. */
export function notice(env: Env, library: Library, idea: Sent, link: string) {
  return deliver(
    env,
    library.email,
    `New idea: ${idea.title}`,
    lines(
      `${idea.name || "Someone"} proposed an idea on ${library.board}:`,
      "",
      idea.title,
      idea.details && `\n${idea.details}`,
      "",
      "It's waiting in the Content tab, under Ideas: approve it to put it on the board. Set its status and write a reply there too.",
      "",
      `What they see of it: ${link}`,
    ),
    idea.email || undefined,
  );
}

/** To the author, if they left an e-mail: thanks, and the private link to follow it. */
export function thanks(env: Env, library: Library, idea: Sent, link: string) {
  return deliver(
    env,
    idea.email,
    `Thanks for your idea: ${idea.title}`,
    lines(
      `Hi${idea.name ? ` ${idea.name}` : ""},`,
      "",
      `Thanks for your idea. ${library.reader || "We"} ${library.reader ? "reads" : "read"} every one before it goes on the board.`,
      "",
      "Follow it here: you'll see when it's on the board, where it stands and the reply.",
      link,
      "",
      library.reader ? `${library.reader}, ${library.name}` : library.name,
    ),
    library.email || undefined,
  );
}
