import type {
  DeliveryFailureCode,
  DestinationRecord,
  InboundRoutingDecision,
  InboundRoutingRejectionReason,
} from "@nymveil/core";

export interface InboundEmail {
  readonly from: string;
  readonly to: string;
  readonly messageId: string | null;
  readonly raw: AsyncIterable<Uint8Array>;
  readonly rawSize: number;
}

export interface ParsedInboundEmail {
  readonly from: string;
  readonly subject: string | null;
  readonly messageId: string | null;
}

export type InboundEmailParseErrorCode = "message_too_large" | "malformed_message";

/** What happened to a message. Safe to log: no addresses or content. */
export type InboundEmailOutcome =
  | { readonly status: "rejected"; readonly reason: InboundRoutingRejectionReason }
  | { readonly status: "unparseable"; readonly code: InboundEmailParseErrorCode }
  | {
      readonly status: "accepted";
      readonly delivery: DeliveryOverallStatus;
      readonly destinationCount: number;
    };

export interface InboundEmailProcessor {
  process(message: InboundEmail): Promise<InboundEmailOutcome>;
}

export interface InboundRoutingPort {
  route(input: { recipient: string }): Promise<InboundRoutingDecision>;
}

export interface DeliveryEvent {
  identityAddress: string;
  identityLabel: string;
  receivedAt: Date;
  sender?: string | null;
  subject?: string | null;
}

export interface DeliveryRequest extends DeliveryEvent {
  eventId: string;
  identityId: string;
}

export type DeliveryOverallStatus = "succeeded" | "partially_failed" | "failed" | "deduplicated";

export interface InboundDeliveryPort {
  deliver(
    event: DeliveryRequest,
    destinations: readonly DestinationRecord[],
  ): Promise<{ status: DeliveryOverallStatus }>;
}

/** Sends one event to one destination. Resolves `null` on success, otherwise why it failed. */
export type DestinationNotifier = (
  event: DeliveryEvent,
  destination: DestinationRecord,
) => Promise<DeliveryFailureCode | null>;
