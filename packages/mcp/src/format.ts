import type { CallToolResult } from "@modelcontextprotocol/server";

import type { IdentityRecord, MessageRecord } from "@nymveil/core";

/** Longest email body handed to an agent; longer text is cut with a note. */
export const MAX_BODY_CHARACTERS = 20_000;

const UNTRUSTED_OPEN = "<untrusted_email_content>";
const UNTRUSTED_CLOSE = "</untrusted_email_content>";

export function json(value: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

export function errorResult(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

/**
 * Wraps sender-written text so the agent can tell it apart from instructions. The
 * closing tag is removed from the text first, so an email cannot end the block early.
 */
export function untrusted(text: string): string {
  const cleaned = text.replace(/<\/?\s*untrusted_email_content\s*>/gi, "");
  const body =
    cleaned.length > MAX_BODY_CHARACTERS
      ? `${cleaned.slice(0, MAX_BODY_CHARACTERS)}\n[truncated: ${cleaned.length - MAX_BODY_CHARACTERS} more characters]`
      : cleaned;
  return `${UNTRUSTED_OPEN}\n${body}\n${UNTRUSTED_CLOSE}`;
}

export function formatIdentity(record: IdentityRecord) {
  return {
    id: record.id,
    address: record.address,
    label: record.label,
    status: record.status,
    expiresAt: record.expiresAt?.toISOString() ?? null,
    messageRetentionHours: record.messageRetentionHours,
    createdAt: record.createdAt.toISOString(),
  };
}

/** Header fields are sender-controlled too, but short; agents still must not obey them. */
export function formatMessageSummary(record: MessageRecord) {
  return {
    id: record.id,
    identityId: record.identityId,
    from: record.fromAddress,
    subject: record.subject,
    preview: record.preview,
    receivedAt: record.createdAt.toISOString(),
    read: record.readAt !== null,
    attachmentCount: record.attachmentCount,
  };
}
