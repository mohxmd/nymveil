import { InboundEmailParseError, parseInboundEmail, type EmailParsingLimits } from "./parser";
import type {
  InboundEmail,
  InboundEmailProcessor,
  InboundMessagePort,
  InboundNotificationPort,
  InboundRoutingPort,
} from "./types";

export interface InboundEmailProcessorDependencies {
  readonly routing: InboundRoutingPort;
  readonly messages: InboundMessagePort;
  readonly notifications: InboundNotificationPort;
  readonly now?: () => Date;
  readonly parsingLimits?: Partial<EmailParsingLimits>;
}

/** Stable per-message id, so a resent or retried email is stored and notified once. */
function eventId(message: InboundEmail, parsedMessageId: string | null): string {
  return parsedMessageId ?? message.messageId ?? `no-message-id:${message.to}:${message.rawSize}`;
}

export function createInboundEmailProcessor({
  routing,
  messages,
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

      const { identity, destinations } = decision;
      const id = eventId(message, parsed.messageId);
      const receivedAt = now();
      const routesToInbox = destinations.some((destination) => destination.provider === "inbox");
      const notificationTargets = destinations.filter(
        (destination) => destination.provider !== "inbox",
      );

      // Stored before notifying, and a storage failure throws: a notification must never
      // point at a message the inbox does not have.
      const stored = routesToInbox
        ? await messages.save({
            eventId: id,
            userId: identity.userId,
            identityId: identity.id,
            messageRetentionHours: identity.messageRetentionHours,
            receivedAt,
            email: parsed,
          })
        : null;
      if (stored === "full") return { status: "rejected", reason: "quota_exceeded" };

      const notified =
        notificationTargets.length === 0
          ? null
          : await notifications.send(
              {
                eventId: id,
                identityId: identity.id,
                identityAddress: identity.address,
                identityLabel: identity.label,
                receivedAt,
                sender: parsed.from || null,
                subject: parsed.subject,
                verificationCode: parsed.verificationCode,
              },
              notificationTargets,
            );

      return {
        status: "accepted",
        message: stored,
        notifications: notified?.status ?? null,
        destinationCount: destinations.length,
      };
    },
  };
}
