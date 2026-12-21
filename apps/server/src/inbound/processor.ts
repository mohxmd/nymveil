import type { DestinationRecord } from "@nymveil/core";

import type { DeliveryOverallStatus, DeliveryRequest } from "./delivery";
import { InboundEmailParseError, parseInboundEmail, type EmailParsingLimits } from "./parser";
import type { InboundRoutingPort } from "./routing";
import type { InboundEmail, InboundEmailProcessor } from "./types";

export interface InboundDeliveryPort {
  deliver(
    event: DeliveryRequest,
    destinations: readonly DestinationRecord[],
  ): Promise<{ status: DeliveryOverallStatus }>;
}

export interface InboundEmailProcessorDependencies {
  readonly routing: InboundRoutingPort;
  readonly delivery: InboundDeliveryPort;
  readonly now?: () => Date;
  readonly parsingLimits?: Partial<EmailParsingLimits>;
}

/** Stable per-message id for idempotent delivery; Cloudflare may retry a failed handler. */
function eventId(message: InboundEmail, parsedMessageId: string | null): string {
  return parsedMessageId ?? message.messageId ?? `no-message-id:${message.to}:${message.rawSize}`;
}

export function createInboundEmailProcessor({
  routing,
  delivery,
  now = () => new Date(),
  parsingLimits,
}: InboundEmailProcessorDependencies): InboundEmailProcessor {
  return {
    async process(message) {
      const decision = await routing.route({ recipient: message.to });

      // Discard unknown, expired, or torched recipients before consuming the raw stream.
      if (!decision.accepted) {
        return { status: "rejected", reason: decision.reason };
      }

      let parsed;
      try {
        parsed = await parseInboundEmail(message, parsingLimits);
      } catch (error) {
        if (error instanceof InboundEmailParseError) {
          return { status: "unparseable", code: error.code };
        }
        throw error;
      }

      const result = await delivery.deliver(
        {
          eventId: eventId(message, parsed.messageId),
          identityId: decision.identity.id,
          identityAddress: decision.identity.address,
          identityLabel: decision.identity.label,
          receivedAt: now(),
          sender: parsed.from || null,
          subject: parsed.subject,
        },
        decision.destinations,
      );

      return {
        status: "accepted",
        delivery: result.status,
        destinationCount: decision.destinations.length,
      };
    },
  };
}
