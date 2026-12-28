import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { notShown, showcaseSections } from "./showcase.ts";

const listed = showcaseSections.flatMap(({ items }) => items.map(({ name }) => name));

test("every component in the kit has an example or a reason", () => {
  const components = readdirSync(join(import.meta.dir, "../../../../packages/ui/src/components"));
  const known = new Set([...listed, ...notShown.map(({ name }) => name)]);
  expect(components.filter((name) => !known.has(name))).toEqual([]);
});

test("every example is listed once", () => {
  const files = readdirSync(join(import.meta.dir, "../components/showcase/examples"));
  expect([...listed].sort()).toEqual(files.map((file) => file.replace(".svelte", "")).sort());
});
