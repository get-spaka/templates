// The records Spaka gives a module are as pages see them: text escaped for
// HTML, Markdown made into HTML. The e-mails' plain text wants them back.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

/** "O&#39;Brien" → "O'Brien". */
export const decodeEntities = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, name: string) => ENTITIES[name] ?? "");

/** HTML as plain lines: each paragraph or list item on its own line. */
export const plainText = (html: string) =>
  decodeEntities(
    html
      .replace(/<\/(p|li|h\d)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
