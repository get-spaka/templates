// Each changeset a pull request adds starts with a Conventional Commits line
// whose subject starts with a verb in the imperative (Q759): that line goes
// into the template's CHANGELOG.md. Reads the changesets that the pull request
// adds since the base it is given, "origin/main" in check.yml.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { header } from "./imperative.mjs";

/** What is wrong with a changeset's first line, or nothing; an empty changeset has none. */
export function firstLine(text) {
  const summary = text.replace(/^---\r?\n[\s\S]*?^---\r?\n?/m, "").trim();
  const line = summary.split(/\r?\n/)[0]?.trim();
  return line ? header(line) : undefined;
}

if (process.argv[1] === import.meta.filename) {
  const base = process.argv[2] ?? "origin/main";
  const added = execFileSync("git", ["diff", "--name-only", "--diff-filter=A", `${base}...HEAD`, "--", ".changeset"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter((path) => /^\.changeset\/[^/]+\.md$/.test(path) && path !== ".changeset/README.md");
  const wrong = added.flatMap((path) => {
    const found = firstLine(readFileSync(path, "utf8"));
    return found ? [`${path}: ${found}`] : [];
  });
  if (wrong.length > 0) {
    console.error(wrong.join("\n"));
    process.exitCode = 1;
  } else console.log(`✓ Changesets: ${added.length} added, each starting with a verb in the imperative.`);
}
