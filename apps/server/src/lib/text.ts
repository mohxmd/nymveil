/** Helpers for turning untrusted text and HTML into safe, normalized plain text. */

// C0 controls and DEL, except tab (0x09), line feed (0x0a) and carriage return (0x0d).
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const BLOCK_TAG =
  /^(address|article|aside|blockquote|div|dl|fieldset|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tr|ul)$/i;

/** Normalizes newlines and whitespace and strips control characters; empty results become `null`. */
export function normalizeText(value: string | undefined | null): string | null {
  if (!value) {
    return null;
  }

  const normalized = value
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .replace(CONTROL_CHARACTERS, "");

  return normalized || null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Index of the `>` closing a tag opened before `start`, skipping quoted attribute values; -1 if none. */
function findTagEnd(value: string, start: number): number {
  let quote: '"' | "'" | null = null;

  for (let index = start; index < value.length; index += 1) {
    const character = value[index];

    if (quote !== null) {
      if (character === quote) {
        quote = null;
      }
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index;
    }
  }

  return -1;
}

/**
 * Strips markup to plain text without an HTML engine. Drops comments, `<script>` and
 * `<style>` content, and turns block-level tags into line breaks. Not a sanitizer:
 * escape the result before rendering it as HTML.
 */
export function htmlToText(value: string): string {
  const parts: string[] = [];
  let index = 0;
  const lowercaseValue = value.toLowerCase();

  while (index < value.length) {
    const nextTag = value.indexOf("<", index);
    if (nextTag === -1) {
      parts.push(value.slice(index));
      break;
    }
    parts.push(value.slice(index, nextTag));
    index = nextTag;

    if (value.startsWith("<!--", index)) {
      const commentEnd = value.indexOf("-->", index + 4);
      index = commentEnd === -1 ? value.length : commentEnd + 3;
      continue;
    }

    const tagEnd = findTagEnd(value, index + 1);

    if (tagEnd === -1) {
      parts.push("<");
      index += 1;
      continue;
    }

    const rawTag = value.slice(index + 1, tagEnd).trim();
    const closing = rawTag.startsWith("/");
    const tagName = rawTag
      .replace(/^\/?\s*/, "")
      .split(/[\s/>]/, 1)[0]
      ?.toLowerCase();

    if (!closing && (tagName === "script" || tagName === "style")) {
      const closingTag = lowercaseValue.indexOf(`</${tagName}`, tagEnd + 1);

      if (closingTag === -1) {
        break;
      }

      const closingEnd = findTagEnd(value, closingTag + tagName.length + 2);
      index = closingEnd === -1 ? value.length : closingEnd + 1;
      continue;
    }

    if (tagName && (tagName === "br" || BLOCK_TAG.test(tagName))) {
      parts.push("\n");
    }

    index = tagEnd + 1;
  }

  return normalizeText(parts.join("")) ?? "";
}

/** Escapes plain text and keeps its line breaks as `<br>`. */
export function textToSafeHtml(value: string | null): string | null {
  if (!value) {
    return null;
  }

  return value.split("\n").map(escapeHtml).join("<br>");
}
