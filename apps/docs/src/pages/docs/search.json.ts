import type { APIRoute } from "astro";
import { render } from "astro:content";

import { docsPages, docsPath } from "#lib/docs/pages.ts";
import { createSearchEntries } from "#lib/docs/search-index.ts";

export const GET: APIRoute = async () => {
  const entries = await Promise.all(
    docsPages.map(async (page) => {
      const { headings } = await render(page);
      return createSearchEntries(
        { title: page.data.title, path: docsPath(page), body: page.body ?? "" },
        headings,
      );
    }),
  );

  return Response.json(entries.flat());
};
