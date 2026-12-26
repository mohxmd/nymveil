import { isAgent, type Caller, type DomainRecord, type IdentityRecord } from "./types";

/** Longest header value that Cloudflare Email Sending takes. */
const MAX_REFERENCES_LENGTH = 2048;
const MAX_SUBJECT_LENGTH = 900;
const MESSAGE_ID = /<[\x21-\x3b\x3d\x3f-\x7e]+>/g;

export interface ReplyPolicyInput {
  caller: Caller;
  /** Whether this account may send at all. */
  accountCanSend: boolean;
  /** Hostnames that are set up for sending. */
  sendingDomains: ReadonlySet<string>;
  identity: Pick<IdentityRecord, "status" | "expiresAt">;
  domain: Pick<DomainRecord, "hostname" | "status">;
  now: Date;
}

/** An email can try to trick an agent into sending mail, so only people may. */
export function canReply({
  caller,
  accountCanSend,
  sendingDomains,
  identity,
  domain,
  now,
}: ReplyPolicyInput): boolean {
  return (
    accountCanSend &&
    !isAgent(caller) &&
    identity.status === "active" &&
    (identity.expiresAt === null || identity.expiresAt > now) &&
    domain.status === "verified" &&
    sendingDomains.has(domain.hostname)
  );
}

export function replySubject(subject: string | null | undefined): string {
  const original = subject?.replace(/\s+/g, " ").trim() ?? "";
  const reply = /^re:/i.test(original) ? original : `Re: ${original}`.trim();
  return Array.from(reply).slice(0, MAX_SUBJECT_LENGTH).join("");
}

/**
 * Headers that put a reply in the conversation it answers. The ids come from the sender, so
 * only well-formed ones are used. A long conversation keeps its first message and the latest.
 */
export function replyHeaders(
  messageId: string | null | undefined,
  references: string | null | undefined,
): Record<string, string> {
  const id = messageId?.match(MESSAGE_ID)?.[0];
  if (!id || id.length > MAX_REFERENCES_LENGTH) return {};

  const ids = (references?.match(MESSAGE_ID) ?? []).filter((reference) => reference !== id);
  ids.push(id);
  while (ids.length > 1 && ids.join(" ").length > MAX_REFERENCES_LENGTH) {
    ids.splice(ids.length > 2 ? 1 : 0, 1);
  }
  return { "In-Reply-To": id, References: ids.join(" ") };
}
