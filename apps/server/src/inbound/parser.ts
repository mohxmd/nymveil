import type { InboundEmail, InboundEmailAttachment, ParsedInboundEmail } from "@nymveil/core";
import PostalMime from "postal-mime";
import type { Address, Attachment, Email, Mailbox, PostalMimeOptions } from "postal-mime";

import { asyncIterableToReadableStream, limitBytes, StreamLimitError } from "../lib/streams";
import { htmlToText, normalizeText, textToSafeHtml } from "../lib/text";

export const defaultEmailParsingLimits = {
  maxMessageSize: 10 * 1024 * 1024,
  maxAttachmentSize: 5 * 1024 * 1024,
  maxHeadersSize: 256 * 1024,
  maxNestingDepth: 32,
  maxRfc822NestingDepth: 3,
} as const;

export type EmailParsingLimits = {
  [Key in keyof typeof defaultEmailParsingLimits]: number;
};

export type InboundEmailParseErrorCode =
  | "message_too_large"
  | "attachment_too_large"
  | "malformed_message";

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

function mailboxAddress(address: Address | undefined): string | null {
  if (!address || !isMailbox(address)) {
    return null;
  }

  const normalized = address.address.trim().toLowerCase();
  return normalized || null;
}

function isMailbox(address: Address): address is Mailbox {
  return "address" in address && typeof address.address === "string";
}

function attachmentSize(attachment: Attachment): number {
  if (typeof attachment.content === "string") {
    return new TextEncoder().encode(attachment.content).byteLength;
  }

  return attachment.content.byteLength;
}

function normalizeAttachment(
  attachment: Attachment,
  maxAttachmentSize: number,
): InboundEmailAttachment {
  const size = attachmentSize(attachment);

  if (size > maxAttachmentSize) {
    throw new InboundEmailParseError(
      "attachment_too_large",
      "An inbound email attachment exceeds the configured size limit.",
    );
  }

  return {
    filename: attachment.filename?.trim() || null,
    mimeType: attachment.mimeType.toLowerCase(),
    disposition: attachment.disposition,
    contentId: attachment.contentId?.trim() || null,
    size,
  };
}

function normalizeParsedEmail(
  message: InboundEmail,
  email: Email,
  maxAttachmentSize: number,
): ParsedInboundEmail {
  // HTML is reduced to escaped text: untrusted markup is never passed through.
  const htmlAsText = normalizeText(htmlToText(email.html ?? ""));
  const text = normalizeText(email.text) ?? htmlAsText;
  const html = textToSafeHtml(htmlAsText);

  return {
    from: mailboxAddress(email.from) ?? message.from,
    to: message.to,
    subject: normalizeText(email.subject),
    text,
    html,
    messageId: normalizeText(email.messageId) ?? message.messageId,
    date: normalizeText(email.date),
    attachments: email.attachments.map((attachment) =>
      normalizeAttachment(attachment, maxAttachmentSize),
    ),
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
    attachmentEncoding: "arraybuffer",
    maxHeadersSize: limits.maxHeadersSize,
    maxNestingDepth: limits.maxNestingDepth,
    maxRfc822NestingDepth: limits.maxRfc822NestingDepth,
  };

  try {
    const email = await PostalMime.parse(
      asyncIterableToReadableStream(limitBytes(message.raw, limits.maxMessageSize)),
      parserOptions,
    );

    return normalizeParsedEmail(message, email, limits.maxAttachmentSize);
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
