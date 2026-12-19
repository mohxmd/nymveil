import { eq } from "drizzle-orm";

import {
  decideInboundRoute,
  normalizeAddress,
  type DestinationRecord,
  type InboundRoutingDecision,
} from "@nymveil/core";
import { destination, domain, identity, identityDestination, type Database } from "@nymveil/db";

import type { DeliveryOverallStatus, NymveilDeliveryRequest } from "./delivery";
import { InboundEmailParseError, parseInboundEmail, type EmailParsingLimits } from "./parser";
import type { InboundEmail, InboundEmailProcessor } from "./types";

export interface InboundRoutingPort {
  route(input: { recipient: string }): Promise<InboundRoutingDecision>;
}

export interface InboundDeliveryPort {
  deliver(
    event: NymveilDeliveryRequest,
    destinations: readonly DestinationRecord[],
  ): Promise<{ status: DeliveryOverallStatus }>;
}

export interface InboundEmailProcessorDependencies {
  readonly routing: InboundRoutingPort;
  readonly delivery: InboundDeliveryPort;
  readonly now?: () => Date;
  readonly parsingLimits?: Partial<EmailParsingLimits>;
}

export function createInboundRouter(
  db: Database,
  now: () => Date = () => new Date(),
): InboundRoutingPort {
  return {
    async route({ recipient }) {
      let address: string;
      try {
        address = normalizeAddress(recipient);
      } catch {
        return { accepted: false, reason: "invalid_recipient" };
      }

      const [targetIdentity] = await db
        .select()
        .from(identity)
        .where(eq(identity.address, address))
        .limit(1);

      if (!targetIdentity) {
        return { accepted: false, reason: "identity_not_found" };
      }

      const [parentDomain, routes, userDestinations] = await Promise.all([
        db.select().from(domain).where(eq(domain.id, targetIdentity.domainId)).limit(1),
        db
          .select()
          .from(identityDestination)
          .where(eq(identityDestination.identityId, targetIdentity.id)),
        db.select().from(destination).where(eq(destination.userId, targetIdentity.userId)),
      ]);

      return decideInboundRoute({
        identity: targetIdentity,
        domain: parentDomain[0] ?? null,
        routes,
        destinations: userDestinations,
        now: now(),
      });
    },
  };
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
