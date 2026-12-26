export interface SearchEntry {
  id: string;
  page: string;
  heading: string;
  text: string;
}

interface Heading {
  slug: string;
  text: string;
}

function toPlainText(markdown: string): string {
  return markdown
    .replace(/^```.*$/gm, "")
    .replace(/^\|[\s|:-]+\|$/gm, "")
    .replace(/^> ?(\[!\w+\])?/gm, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .replaceAll("|", " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits a page at its headings, so a result opens at the right place. */
export function createSearchEntries(
  page: { title: string; path: string; body: string },
  headings: readonly Heading[],
): SearchEntry[] {
  const sections: string[][] = [[]];
  let inCode = false;

  for (const line of page.body.split(/\r?\n/)) {
    if (line.startsWith("```")) inCode = !inCode;
    if (!inCode && /^#{1,6} /.test(line)) sections.push([]);
    else sections.at(-1)?.push(line);
  }

  if (sections.length !== headings.length + 1) {
    throw new Error(`The headings of "${page.title}" don't match its Markdown.`);
  }

  return sections.map((lines, index) => {
    const heading = headings[index - 1];
    return {
      id: heading ? `${page.path}#${heading.slug}` : page.path,
      page: page.title,
      heading: heading?.text ?? "",
      text: toPlainText(lines.join("\n")),
    };
  });
}
