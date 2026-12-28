import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findViolations } from "./rules";

const root = join(import.meta.dir, "../../..");
const folders = ["apps/web/src", "apps/docs/src", "packages/ui/src"];
const sources = new Bun.Glob("**/*.{svelte,astro,ts}");

let checked = 0;
let failures = 0;

for (const folder of folders) {
  for (const file of sources.scanSync({ cwd: join(root, folder) })) {
    if (file.endsWith(".test.ts")) continue;
    checked++;
    const source = readFileSync(join(root, folder, file), "utf8");
    const inKit = folder.startsWith("packages/ui/");
    for (const { line, message } of findViolations(source, { inKit })) {
      failures++;
      console.error(`${folder}/${file.replaceAll("\\", "/")}:${line} ${message}`);
    }
  }
}

if (checked === 0) throw new Error("Found no files to check.");
if (failures > 0) {
  console.error(`\n${failures} to fix. The rules are in packages/ui/README.md.`);
  process.exit(1);
}
console.log(`UI rules: ${checked} files pass.`);
