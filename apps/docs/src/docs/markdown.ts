import { withDashboardUrl, type DocsPage } from "./pages.ts";

/** The page as Markdown that still works after it's copied off the site. */
export function toMarkdown(page: DocsPage, site: URL | undefined): string {
  const body = withDashboardUrl(page.body ?? "").replace(
    /\]\((\/docs[^)]*)\)/g,
    (_, path: string) => `](${new URL(path, site).href})`,
  );

  return `# ${page.data.title}\n\n${page.data.description}\n\n${body.trim()}\n`;
}
