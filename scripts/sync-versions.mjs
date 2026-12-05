// After `changeset version` (pnpm release:version): each template's template.json
// takes the version Changesets wrote into its package.json, which the app reads
// there (Q758). Writes only the templates whose version changed; template.json's
// other fields and their order stay as they are.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
for (const id of readdirSync(root).sort()) {
  const manifestFile = join(root, id, "template.json");
  const packageFile = join(root, id, "package.json");
  if (!existsSync(manifestFile) || !existsSync(packageFile)) continue;
  const { version } = JSON.parse(readFileSync(packageFile, "utf8"));
  const text = readFileSync(manifestFile, "utf8");
  const manifest = JSON.parse(text);
  if (!version || manifest.version === version) continue;
  const written = text.replace(/("version"\s*:\s*)"[^"]*"/, `$1${JSON.stringify(version)}`);
  if (JSON.parse(written).version !== version)
    throw new Error(`${id}/template.json: its version could not be written.`);
  writeFileSync(manifestFile, written);
  console.log(`${id}: ${manifest.version} → ${version}`);
}
