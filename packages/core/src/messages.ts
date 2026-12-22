/** Default message retention: 30 days. */
export const DEFAULT_MESSAGE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** Longest preview shown in an inbox list. */
export const MAX_MESSAGE_PREVIEW_LENGTH = 200;

export function messageExpiresAt(
  createdAt: Date,
  retentionMs = DEFAULT_MESSAGE_RETENTION_MS,
): Date {
  if (!Number.isSafeInteger(retentionMs) || retentionMs <= 0) {
    throw new TypeError("Message retention must be a positive safe integer.");
  }
  return new Date(createdAt.getTime() + retentionMs);
}

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

/**
 * Readable text from email HTML, for previews and matching. Not a sanitizer: the
 * result must still be escaped wherever it is shown.
 */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (entity) => HTML_ENTITIES[entity] ?? entity);
}

/** Collapses whitespace and cuts to the preview length on a character boundary. */
export function toMessagePreview(text: string | null | undefined): string | null {
  const collapsed = text?.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  if (collapsed.length <= MAX_MESSAGE_PREVIEW_LENGTH) return collapsed;
  return `${Array.from(collapsed)
    .slice(0, MAX_MESSAGE_PREVIEW_LENGTH - 1)
    .join("")}…`;
}
