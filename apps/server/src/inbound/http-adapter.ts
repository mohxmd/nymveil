import { ApiError } from "#lib/errors";
import { createRouter } from "#lib/router";
import { readableStreamToAsyncIterable } from "#lib/streams";
import { enforceRateLimit, type RateLimiter } from "#middleware";
import { NymveilError, type DomainRecord } from "@nymveil/core";

import { MAX_MESSAGE_BYTES } from "./parser";
import { QUOTA_REJECTION, type InboundEmailProcessor } from "./types";

interface ForwardedEmailDependencies {
  processor: InboundEmailProcessor;
  findDomain(forwardingKey: string): Promise<DomainRecord | null>;
  rateLimiter?: RateLimiter;
}

const badRequest = (message: string) => new ApiError("bad_request", 400, message);

/** Envelope addresses are sent URL-encoded, because headers can't carry every character. */
function readAddress(value: string): string {
  let address: string;
  try {
    address = decodeURIComponent(value).trim().toLowerCase();
  } catch {
    throw badRequest("The envelope addresses must be URL-encoded.");
  }
  if (/[\s\p{Cc}]/u.test(address)) throw badRequest("The envelope addresses are invalid.");
  return address;
}

/**
 * Takes mail from Workers that run in the Cloudflare account of a domain's owner. The body is
 * the raw message; the envelope is in `x-email-from`, `x-email-to` and `x-email-size`.
 */
export function createForwardedEmailRouter({
  processor,
  findDomain,
  rateLimiter,
}: ForwardedEmailDependencies) {
  const router = createRouter();

  router.post("/", async (c) => {
    const [, key] = /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "") ?? [];
    const domain = key ? await findDomain(key) : null;
    if (!domain) throw new ApiError("unauthenticated", 401, "The forwarding key is not valid.");

    // By domain: requests from Workers of different owners can share an IP address.
    if (rateLimiter) await enforceRateLimit(c, rateLimiter, `inbound:domain:${domain.id}`);

    const to = readAddress(c.req.header("x-email-to") ?? "");
    const from = readAddress(c.req.header("x-email-from") ?? "");
    const rawSize = Number(c.req.header("x-email-size"));
    const { body } = c.req.raw;
    if (!to || !body || !Number.isSafeInteger(rawSize) || rawSize < 1) {
      throw badRequest("Send the raw message with x-email-to and x-email-size.");
    }
    if (to.slice(to.lastIndexOf("@") + 1) !== domain.hostname) {
      throw new ApiError("forbidden", 403, "This key delivers mail for another domain.");
    }
    // Before looking up the recipient, so the answer doesn't tell whether it exists.
    if (rawSize > MAX_MESSAGE_BYTES) {
      throw new ApiError("bad_request", 413, "The message is too large.");
    }

    const outcome = await processor.process({
      from,
      to,
      messageId: null,
      raw: readableStreamToAsyncIterable(body),
      rawSize,
    });
    c.get("log")?.set({ email: outcome });

    if (outcome.status === "rejected" && outcome.reason === "quota_exceeded") {
      throw new NymveilError("quota_exceeded", QUOTA_REJECTION);
    }
    return c.json({ received: true }, 202);
  });

  return router;
}
