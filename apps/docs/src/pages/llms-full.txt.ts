import type { APIRoute } from "astro";

import { toMarkdown } from "#docs/markdown.ts";
import { docsPages } from "#docs/pages.ts";

export const GET: APIRoute = ({ site }) =>
  new Response(docsPages.map((page) => toMarkdown(page, site)).join("\n---\n\n"));
