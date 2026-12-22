import PostalMime from "postal-mime";
import type { Address, Email, Mailbox, PostalMimeOptions } from "postal-mime";

import { collectBytes, StreamLimitError } from "#lib/streams";
import { normalizeText } from "#lib/text";
import { extractVerificationDetails, toMessagePreview } from "@nymveil/core";

import type { InboundEmail, InboundEmailParseErrorCode, ParsedInboundEmail } from "./types";

const defaultEmailParsingLimits = {
  maxMessageSize: 10 * 1024 * 1024,
  maxHeadersSize: 256 * 1024,
  maxNestingDepth: 32,
  maxRfc822NestingDepth: 3,
} as const;

export type EmailParsingLimits = {
  [Key in keyof typeof defaultEmailParsingLimits]: number;
};

export class InboundEmailParseError extends Error {
  constructor(
    readonly code: InboundEmailParseErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "InboundEmailParseError";
  }
}

function messageTooLarge(): InboundEmailParseError {
  return new InboundEmailParseError(
    "message_too_large",
    "The inbound email exceeds the configured message size limit.",
  );
}

function assertLimits(limits: EmailParsingLimits): void {
  for (const value of Object.values(limits)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError("Email parsing limits must be non-negative safe integers.");
    }
  }
}

function isMailbox(address: Address): address is Mailbox {
  return "address" in address && typeof address.address === "string";
}

function normalizeMailbox(mailbox: Mailbox): string | null {
  return mailbox.address.trim().toLowerCase() || null;
}

function mailboxAddress(address: Address | undefined): string | null {
  return address && isMailbox(address) ? normalizeMailbox(address) : null;
}

/** Flattens address groups into unique, normalized addresses. */
function mailboxAddresses(addresses: readonly Address[] | undefined): string[] {
  const result = new Set<string>();
  for (const address of addresses ?? []) {
    const mailboxes = isMailbox(address) ? [address] : (address.group ?? []);
    for (const mailbox of mailboxes) {
      const normalized = normalizeMailbox(mailbox);
      if (normalized) result.add(normalized);
    }
  }
  return [...result];
}

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

// Preview text only; it is shown escaped, so this needs readability, not safety.
function htmlToText(html: string | undefined): string | undefined {
  return html
    ?.replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (entity) => HTML_ENTITIES[entity] ?? entity);
}

function normalizeParsedEmail(
  message: InboundEmail,
  raw: Uint8Array<ArrayBuffer>,
  email: Email,
): ParsedInboundEmail {
  const preview = toMessagePreview(email.text ?? htmlToText(email.html));
  return {
    raw,
    from: mailboxAddress(email.from) ?? message.from,
    to: mailboxAddresses(email.to),
    subject: normalizeText(email.subject),
    messageId: normalizeText(email.messageId) ?? message.messageId,
    inReplyTo: normalizeText(email.inReplyTo),
    preview: preview && normalizeText(preview),
    verificationCode: extractVerificationDetails({
      subject: email.subject,
      text: email.text,
      html: email.html,
    }).code,
    attachmentCount: email.attachments.length,
  };
}

export async function parseInboundEmail(
  message: InboundEmail,
  options: Partial<EmailParsingLimits> = {},
): Promise<ParsedInboundEmail> {
  const limits: EmailParsingLimits = {
    ...defaultEmailParsingLimits,
    ...options,
  };
  assertLimits(limits);

  if (message.rawSize > limits.maxMessageSize) {
    throw messageTooLarge();
  }

  const parserOptions: PostalMimeOptions = {
    maxHeadersSize: limits.maxHeadersSize,
    maxNestingDepth: limits.maxNestingDepth,
    maxRfc822NestingDepth: limits.maxRfc822NestingDepth,
  };

  try {
    // Read once: the same bytes are parsed here and stored encrypted for the inbox.
    const raw = await collectBytes(message.raw, limits.maxMessageSize);
    const email = await PostalMime.parse(raw, parserOptions);

    return normalizeParsedEmail(message, raw, email);
  } catch (error) {
    if (error instanceof InboundEmailParseError) {
      throw error;
    }
    if (error instanceof StreamLimitError) {
      throw messageTooLarge();
    }

    throw new InboundEmailParseError("malformed_message", "The inbound email could not be parsed.");
  }
}
