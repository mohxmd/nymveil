import { expect, test } from "bun:test";

import { createSearchEntries } from "./search-index.ts";

const page = {
  title: "Webhooks",
  path: "/docs/webhooks",
  body: "Intro with a [link](/docs).\n\n> [!NOTE]\n> Careful.\n\n## Create one\n\n```bash\n# not a heading\ncurl\n```\n\n| A | B |\n| - | - |\n| `x` | y |",
};

test("splits a page at its headings and links to them", () => {
  expect(createSearchEntries(page, [{ slug: "create-one", text: "Create one" }])).toEqual([
    { id: "/docs/webhooks", page: "Webhooks", heading: "", text: "Intro with a link. Careful." },
    {
      id: "/docs/webhooks#create-one",
      page: "Webhooks",
      heading: "Create one",
      text: "# not a heading curl A B x y",
    },
  ]);
});

test("fails when the headings don't match", () => {
  expect(() => createSearchEntries(page, [])).toThrow("don't match");
});
