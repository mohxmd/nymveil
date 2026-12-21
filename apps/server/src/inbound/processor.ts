import { InboundEmailParseError, parseInboundEmail, type EmailParsingLimits } from "./parser";
import type {
  InboundNotificationPort,
  InboundEmail,
  InboundEmailProcessor,
  InboundRoutingPort,
} from "./types";

export interface InboundEmailProcessorDependencies {
  readonly routing: InboundRoutingPort;
  readonly notifications: InboundNotificationPort;
  readonly now?: () => Date;
  readonly parsingLimits?: Partial<EmailParsingLimits>;
}

/** Stable per-message id for idempotent notifications; Cloudflare may retry a failed handler. */
function eventId(message: InboundEmail, parsedMessageId: string | null): string {
  return parsedMessageId ?? message.messageId ?? `no-message-id:${message.to}:${message.rawSize}`;
}

export function createInboundEmailProcessor({
  routing,
  notifications,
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

      const result = await notifications.send(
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
        notifications: result.status,
        destinationCount: decision.destinations.length,
      };
    },
  };
}
