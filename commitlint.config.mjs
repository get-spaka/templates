// Conventional Commits (Q756), as in get-spaka/spaka: each commit's message,
// checked by Lefthook's commit-msg hook, and each pull request's title,
// checked by pr-title.yml, since a squash merge makes the title main's commit.
// `type(scope): what changes`, in 100 characters at most; the body's lines are
// as long as they need. Run through npx, as Biome is: nothing to install.
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
