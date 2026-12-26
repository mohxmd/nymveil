import { defineHastPlugin, defineMdastPlugin } from "satteri";

import { fillPlaceholders } from "./placeholders.ts";

export const placeholders = (values: Record<string, string>) =>
  defineMdastPlugin({
    name: "placeholders",
    text: (node, ctx) => ctx.setField(node, "value", fillPlaceholders(node.value, values)),
    inlineCode: (node, ctx) => ctx.setField(node, "value", fillPlaceholders(node.value, values)),
    code: (node, ctx) => ctx.setField(node, "value", fillPlaceholders(node.value, values)),
    link: (node, ctx) => ctx.setField(node, "url", fillPlaceholders(node.url, values)),
  });

const calloutTitles: Record<string, string> = { NOTE: "Note", WARNING: "Warning" };

/** Styles GitHub's `> [!NOTE]` and `> [!WARNING]` quotes, which GitHub shows the same way. */
export const callouts = defineMdastPlugin({
  name: "callouts",
  blockquote(node, ctx) {
    const [paragraph] = node.children;
    const text = paragraph?.type === "paragraph" ? paragraph.children[0] : undefined;
    if (text?.type !== "text") return;

    const [marker, type = ""] = /^\[!(\w+)\]\s*/.exec(text.value) ?? [];
    const title = calloutTitles[type];
    if (!marker) return;
    if (!title) throw new Error(`Unknown callout: ${marker.trim()}`);

    ctx.setField(text, "value", text.value.slice(marker.length));
    ctx.setField(node, "data", {
      hName: "div",
      hProperties: { "data-callout": type.toLowerCase() },
    });
    ctx.prependChild(node, {
      type: "paragraph",
      children: [{ type: "strong", children: [{ type: "text", value: title }] }],
    });
  },
});

/** Makes each section heading a link to itself. Runs after the headings have their ids. */
export const headingLinks = defineHastPlugin({
  name: "heading-links",
  element: {
    filter: ["h2", "h3"],
    visit(node, ctx) {
      const { id } = node.properties;
      if (typeof id !== "string") return;

      // Releases share one page and repeat headings such as "Added".
      const release = /\/changelog\/(.+)\.md$/.exec(ctx.fileURL?.pathname ?? "")?.[1];
      const anchor = release ? `${release}-${id}` : id;
      ctx.setProperty(node, "id", anchor);
      ctx.setProperty(node, "children", [
        {
          type: "element",
          tagName: "a",
          properties: { href: `#${anchor}`, className: ["heading-link"] },
          children: [...node.children],
        },
      ]);
    },
  },
});
