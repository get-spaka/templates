// One idea: {% load idea id: params.id %} on its own page (/idea?id=<id>), or
// {% load idea token: params.t %} on the private link's (/mine?t=<token>).
// With neither, the most voted idea; `mine: true` marks the private link's
// page, which opens nothing without a token it knows.
// By token, an idea the maker has not read yet is `waiting`, shown as it was
// sent; a token the site does not know opens nothing (`found` is false).

import { ideas, voterOf } from "./lib/board.ts";
import { byToken } from "./lib/links.ts";
import type { Context } from "./lib/types.ts";

export async function load(args: { id?: string; token?: string; mine?: boolean; voter?: string }, context: Context) {
  const token = String(args.token ?? "").trim();
  const link = token ? await byToken(context.sql, token) : undefined;
  // The private link's page asks with `mine`: without a token it knows, it opens nothing.
  if ((token || args.mine) && !link) return { found: false };
  const asked = link ? link.idea : String(args.id ?? "").trim();
  const { ideas: all } = await ideas(context, voterOf(args.voter));
  // With no id, the most voted idea: the page opened bare shows one, as the board does.
  const id = asked || [...all].sort((a, b) => b.count - a.count)[0]?.id || "";
  if (!id) return { found: false };
  const idea = all.find((i) => i.id === id);
  if (idea) return { found: true, waiting: false, idea };
  if (!link) return { found: false };
  // As sent, escaped as a record's texts are: it is a visitor's, and no record shows it yet.
  return {
    found: true,
    waiting: true,
    idea: { id, title: escapeHtml(link.title), details: paragraphs(link.details), url: "" },
  };
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const paragraphs = (text: string) =>
  text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
