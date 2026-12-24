import { getCollection, type CollectionEntry } from "astro:content";
import { PUBLIC_DASHBOARD_URL } from "astro:env/client";

import { docsSections } from "./navigation.ts";

export type DocsPage = CollectionEntry<"docs">;

const placeholderUrl = "https://app.example.com";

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
    throw new Error(`Add ${id}.md to src/docs/navigation.ts.`);
  }
}

export const docsPath = ({ id }: DocsPage) => (id === "index" ? "/docs" : `/docs/${id}`);

export const markdownPath = ({ id }: DocsPage) => `/docs/${id}.md`;

export function getHtml(page: DocsPage): string {
  if (!page.rendered) throw new Error(`${page.id}.md has no rendered HTML.`);
  return withDashboardUrl(page.rendered.html);
}

/** Guides are written with a placeholder address; this puts in the real dashboard. */
export const withDashboardUrl = (text: string) =>
  text.replaceAll(placeholderUrl, new URL(PUBLIC_DASHBOARD_URL).origin);
