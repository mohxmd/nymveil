import type { APIRoute, GetStaticPaths } from "astro";

import { toMarkdown } from "#docs/markdown.ts";
import { docsPages, type DocsPage } from "#docs/pages.ts";

export const getStaticPaths = (() =>
  docsPages.map((page) => ({
    params: { page: page.id },
    props: { page },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ page: DocsPage }> = ({ props, site }) =>
  new Response(toMarkdown(props.page, site), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
