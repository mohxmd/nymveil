import { expect, test } from "bun:test";
import { existsSync } from "node:fs";

import { navigation, settingsNavigation } from "../src/routes/(app)/navigation";

const items = [...navigation, ...settingsNavigation].flatMap(({ items }) => items);

for (const { title, href, soon = false } of items) {
  test(`${title} ${soon ? "is marked soon and has no page" : "has a page"}`, () => {
    const page = new URL(`../src/routes/(app)${href}/+page.svelte`, import.meta.url);
    expect(existsSync(page)).toBe(!soon);
  });
}
