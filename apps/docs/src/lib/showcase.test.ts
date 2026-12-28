import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { notShown, showcaseSections } from "./showcase.ts";

const listed = showcaseSections.flatMap(({ items }) => items.map(({ name }) => name));

const kit = join(import.meta.dir, "../../../../packages/ui/src");

test("every component in the kit has an example or a reason", () => {
  const components = readdirSync(join(kit, "components"));
  const known = new Set([...listed, ...notShown.map(({ name }) => name)]);
  expect(components.filter((name) => !known.has(name))).toEqual([]);
});

test("every effect in the kit has an example", () => {
  const css = readFileSync(join(kit, "effects.css"), "utf8");
  const effects = [...css.matchAll(/^@utility ([a-z-]+) \{/gm)].map(([, name]) => name ?? "");
  expect(effects).toContain("hatched");
  expect(effects.filter((name) => !listed.includes(name))).toEqual([]);
});

test("every example is listed once", () => {
  const files = readdirSync(join(import.meta.dir, "../components/showcase/examples"));
  expect([...listed].sort()).toEqual(files.map((file) => file.replace(".svelte", "")).sort());
});
