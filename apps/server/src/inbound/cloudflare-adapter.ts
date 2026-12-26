import type { ForwardableEmailMessage } from "@cloudflare/workers-types";
import { createLogger } from "evlog";

import { readableStreamToAsyncIterable } from "#lib/streams";

import { QUOTA_REJECTION, type InboundEmail, type InboundEmailProcessor } from "./types";

export type CloudflareEmailHandler = (message: ForwardableEmailMessage) => Promise<void>;

export type CloudflareEmailAdapterErrorCode = "invalid_recipient" | "invalid_raw_size";

export class CloudflareEmailAdapterError extends Error {
  constructor(
    readonly code: CloudflareEmailAdapterErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CloudflareEmailAdapterError";
  }
}

function normalizeEnvelopeAddress(value: string, field: "from" | "to"): string {
  const normalized = value.trim().toLowerCase();

  // An empty MAIL FROM is valid for bounce messages, but the recipient is
  // required for identity lookup and cannot be processed without one.
  if (field === "to" && normalized.length === 0) {
    throw new CloudflareEmailAdapterError(
      "invalid_recipient",
      "The inbound email recipient is required.",
    );
  }

  return normalized;
}

function normalizeRawSize(rawSize: number): number {
  if (!Number.isSafeInteger(rawSize) || rawSize < 0) {
    throw new CloudflareEmailAdapterError(
      "invalid_raw_size",
      "The inbound email raw size must be a non-negative safe integer.",
    );
  }

  return rawSize;
}

export function normalizeCloudflareEmailMessage(message: ForwardableEmailMessage): InboundEmail {
  return {
    from: normalizeEnvelopeAddress(message.from, "from"),
    to: normalizeEnvelopeAddress(message.to, "to"),
    messageId: message.headers.get("message-id")?.trim() || null,
    raw: readableStreamToAsyncIterable(message.raw),
    rawSize: normalizeRawSize(message.rawSize),
  };
}

export function createCloudflareEmailHandler(
  processor: InboundEmailProcessor,
): CloudflareEmailHandler {
  return async (message) => {
    // Email runs outside the Hono request logger. Only the outcome is logged, never
    // addresses or content.
    const log = createLogger({ handler: "email" });
    try {
      const result = await processor.process(normalizeCloudflareEmailMessage(message));
      log.set({ email: result });
      if (result.status === "rejected" && result.reason === "quota_exceeded") {
        message.setReject(QUOTA_REJECTION);
      }
    } catch (error) {
      log.error(error instanceof Error ? error : String(error));
      throw error;
    } finally {
      log.emit();
    }
  };
}
