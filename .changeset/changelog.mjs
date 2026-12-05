// How Changesets writes a changeset into a template's CHANGELOG.md (Q758): its
// first line as Q561 has it, "- fix(menu): what changes", then the pull request
// it was merged in, read from the squash commit's title ("… (#24)"); the lines
// after it, indented under it, which Spaka's check reads as continuing it.
import { execFileSync } from "node:child_process";

function pullRequest(commit) {
  if (!commit) return undefined;
  try {
    const title = execFileSync("git", ["log", "-1", "--format=%s", commit], { encoding: "utf8" }).trim();
    return title.match(/\(#(\d+)\)$/)?.[1];
  } catch {
    return undefined;
  }
}

export default {
  async getReleaseLine(changeset, _type, options) {
    const [first = "", ...rest] = changeset.summary
      .trim()
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => line.trim());
    const number = pullRequest(changeset.commit);
    const link = number && options?.repo ? ` ([#${number}](https://github.com/${options.repo}/pull/${number}))` : "";
    return [`- ${first}${link}`, ...rest.map((line) => `  ${line}`)].join("\n");
  },
  async getDependencyReleaseLine() {
    return "";
  },
};
