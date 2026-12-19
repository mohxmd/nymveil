import PostalMime from "postal-mime";
import type { Address, Email, Mailbox, PostalMimeOptions } from "postal-mime";

import { asyncIterableToReadableStream, limitBytes, StreamLimitError } from "#lib/streams";
import { normalizeText } from "#lib/text";

import type { InboundEmail, ParsedInboundEmail } from "./types";

const defaultEmailParsingLimits = {
  maxMessageSize: 10 * 1024 * 1024,
  maxHeadersSize: 256 * 1024,
  maxNestingDepth: 32,
  maxRfc822NestingDepth: 3,
} as const;

export type EmailParsingLimits = {
  [Key in keyof typeof defaultEmailParsingLimits]: number;
};

export type InboundEmailParseErrorCode = "message_too_large" | "malformed_message";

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

// Only headers are kept: notifications carry metadata, never the body.
function normalizeParsedEmail(message: InboundEmail, email: Email): ParsedInboundEmail {
  return {
    from: mailboxAddress(email.from) ?? message.from,
    subject: normalizeText(email.subject),
    messageId: normalizeText(email.messageId) ?? message.messageId,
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
    const email = await PostalMime.parse(
      asyncIterableToReadableStream(limitBytes(message.raw, limits.maxMessageSize)),
      parserOptions,
    );

    return normalizeParsedEmail(message, email);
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
