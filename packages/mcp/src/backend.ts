import type { IdentityRecord, MessageContent, MessageRecord } from "@nymveil/core";

export interface DomainOption {
  id: string;
  hostname: string;
}

/**
 * Everything the tools need, already bound to one caller. The Worker implements it
 * with its services; a local CLI could implement it over the HTTP API. Methods throw
 * `NymveilError` for expected failures, whose messages are safe to show the agent.
 */
export interface NymveilBackend {
  listDomains(): Promise<DomainOption[]>;
  createIdentity(input: {
    domainId: string;
    label: string;
    /** The part before the @. Omitted means a random one. */
    name?: string;
    /** `null` keeps it until torched. Omitted means the server default for the caller. */
    expiresAt?: string | null;
    /** Omitted means the server default for the caller (24 hours for API keys). */
    messageRetentionHours?: number;
  }): Promise<IdentityRecord>;
  listIdentities(): Promise<IdentityRecord[]>;
  /** Also brings back an expired identity. */
  setIdentityExpiry(identityId: string, expiresAt: string | null): Promise<IdentityRecord>;
  torchIdentity(identityId: string): Promise<IdentityRecord>;
  listMessages(input: {
    identityId?: string;
    /** Words and filters, as `parseMessageSearch` in core reads them. */
    q?: string;
    cursor?: string;
    limit: number;
  }): Promise<{ messages: MessageRecord[]; nextCursor: string | null }>;
  getMessage(messageId: string): Promise<{ message: MessageRecord; content: MessageContent }>;
  /** `index` is the attachment's position in `MessageContent.attachments`. */
  getAttachment(
    messageId: string,
    index: number,
  ): Promise<{ filename: string | null; mimeType: string; bytes: Uint8Array }>;
}
