# Changesets

A pull request that changes a template carries a changeset that names it (Q758). `pnpm changeset` writes one here: choose the template, `@spaka-templates/<id>`, and the bump (patch for a fix, minor for something new), then write the change as a line of its CHANGELOG.md (Q561), its subject starting with a verb in the imperative (Q759), the type one of `feat`, `fix`, `style`, `refactor`, `perf`, `docs`, `chore`:

```md
---
"@spaka-templates/reel": patch
---

fix(menu): fit the links on a phone
```

The template keeps its version in the pull request. Each push to main brings the pull request "chore: release templates" up to date: each template's next version, in its `package.json` and its `template.json`, and its CHANGELOG.md entry. Merging it publishes them.

`pnpm changeset` needs this repository's packages installed once: `pnpm install --filter spaka-templates` (Changesets alone).
