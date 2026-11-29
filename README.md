# Spaka templates

The templates a new website starts from in Spaka, one folder each, in the format described in [`FORMAT.md`](FORMAT.md). This repository is their only source.

## Publishing

The templates are published one by one to `https://templates.spaka.app`, a Cloudflare R2 bucket (Q560, ADR 0016 in Spaka's repository). Each push to main runs `.github/workflows/publish.yml`: every template version main has and the published catalogue lacks is checked as a finished template, then sent into a folder of its own, written once and never overwritten:

- `templates/<id>/<version>/template.zip`: the template, without its cover, hover or `CHANGELOG.md`;
- `templates/<id>/<version>/cover.webp` and `hover.webp`, which the app shows before it downloads the template.

Then `catalogue.json`, last: every published version of the templates main has, each with its manifest, its `.zip`'s path, sha256 and size, and its pictures. Merging a template publishes it alone. A template whose folder leaves main leaves the catalogue; its files stay, until deleted on purpose. The Spaka app ships a copy of the catalogue and the pictures, reads the catalogue when it starts, takes each template's newest version it can open (a template says the oldest app it needs in `"app"`), and downloads its `.zip`, checked against its sha256, when someone views it large or chooses it.

The workflow runs in the `publish` environment, open to main alone, which holds the bucket's token (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) and its name (`R2_BUCKET`). A bucket lock on `templates/` keeps any version from being overwritten or deleted, even with that token. Run by hand with a release's `catalogue.json`, the workflow first takes up that release's files as they are: the first publish took up v17 and the earlier versions it kept. Releases v16 and v17 stay on GitHub; there are no more releases.

To see what would be published, with Node 24 or later and nothing installed:

```sh
node scripts/publish.mjs . --to dist
```

## Pull requests

Each pull request runs `.github/workflows/check.yml`: every template whose files it changes (its `CHANGELOG.md` aside) has a new `version` in `template.json`, not published yet, an entry for it in `CHANGELOG.md`, and passes the checks of a finished template, its packages checked online (Q560). A template removed leaves the catalogue at the next publish. Locally, with Node 24 or later and nothing installed:

```sh
node scripts/publish.mjs . --changed-since origin/main
```

## Making one

Spaka's own repository has this one as a submodule, with the commands that check a template, photograph its pages and find its images, and the skill its agents follow to make one. `scripts/release.mjs` and `scripts/publish.mjs` are the app's own checks, bundled there: they are not edited here.

## Lint

Biome checks every file with `biome.json`, as Spaka's repository does when it points to a commit here, and as the CI does on each push (`.github/workflows/lint.yml`). Lefthook runs it before each commit on the staged files (`lefthook.yml`), applies its fixes and stages them again; what it cannot fix stops the commit. Spaka's `pnpm install` installs the hook in the submodule; in a clone of this repository alone, run once

```sh
npx lefthook install
```

The hook and the CI use Biome 2.6.6, the version in Spaka's `package.json`: change them together.

Each template's licence is in its `template.json`; its fonts and images carry their own licences and credits in its folders, and its packages, listed in its `package.json`, theirs.
