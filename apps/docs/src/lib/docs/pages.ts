import { getCollection, type CollectionEntry } from "astro:content";

import { docsSections } from "./navigation.ts";

export type DocsPage = CollectionEntry<"docs">;

const entries = new Map((await getCollection("docs")).map((page) => [page.id, page]));

export const docsNavigation = docsSections.map(({ pages, ...section }) => ({
  ...section,
  pages: pages.map((id) => {
    const page = entries.get(id);
    if (!page) throw new Error(`src/content/docs/${id}.md is in the sidebar but doesn't exist.`);
    return page;
  }),
}));

export const docsPages = docsNavigation.flatMap(({ pages }) => pages);

for (const id of entries.keys()) {
  if (!docsPages.some((page) => page.id === id)) {
    throw new Error(`Add ${id}.md to src/lib/docs/navigation.ts.`);
  }
}

export const docsPath = ({ id }: DocsPage) => (id === "index" ? "/docs" : `/docs/${id}`);

export const markdownPath = ({ id }: DocsPage) => `/docs/${id}.md`;
