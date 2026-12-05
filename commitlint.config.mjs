// Conventional Commits (Q756), as in get-spaka/spaka: each commit's message,
// checked by Lefthook's commit-msg hook, and each pull request's title,
// checked by pr-title.yml, since a squash merge makes the title main's commit.
// `type(scope): what to change`, in 100 characters at most, the subject
// starting with a verb in the imperative, "fix(menu): fit the links on a
// phone" (Q759, scripts/imperative.mjs); the body's lines are as long as they
// need. Run through npx, as Biome is: nothing to install.
import { imperative } from "./scripts/imperative.mjs";

export default {
  extends: ["@commitlint/config-conventional"],
  plugins: [
    {
      rules: {
        "subject-imperative": ({ subject }) => {
          const found = subject ? imperative(subject) : undefined;
          return [!found, found ?? ""];
        },
      },
    },
  ],
  rules: {
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    "subject-imperative": [2, "always"],
  },
};
