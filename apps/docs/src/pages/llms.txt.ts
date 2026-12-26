import type { APIRoute } from "astro";

import { docsNavigation, markdownPath } from "#lib/docs/pages.ts";
import { siteDescription } from "#lib/links.ts";

export const GET: APIRoute = ({ site }) => {
  const sections = docsNavigation.map(({ title, pages }) => {
    const links = pages.map(
      (page) =>
        `- [${page.data.title}](${new URL(markdownPath(page), site).href}): ${page.data.description}`,
    );
    return `## ${title}\n\n${links.join("\n")}`;
  });

  return new Response(
    `# Nymveil\n\n> ${siteDescription}\n\nAll guides in one file: ${new URL("/llms-full.txt", site).href}\n\n${sections.join("\n\n")}\n`,
  );
};
