import type {
  NotificationFailureCode,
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
  /** The exact bytes received, bounded by the parser's size limit. Never log or notify. */
  readonly raw: Uint8Array<ArrayBuffer>;
  readonly from: string;
  readonly to: readonly string[];
  readonly subject: string | null;
  readonly messageId: string | null;
  readonly inReplyTo: string | null;
  readonly preview: string | null;
  /** Only sent to destinations that opted in. Never log. */
  readonly verificationCode: string | null;
  readonly attachmentCount: number;
}

export type InboundEmailParseErrorCode = "message_too_large" | "malformed_message";

/** The only rejection a sender learns about: the others would tell which addresses exist. */
export const QUOTA_REJECTION = "This address can't take more mail right now. Try again later.";

/** What happened to a message. Safe to log: no addresses or content. */
export type InboundEmailOutcome =
  | { readonly status: "rejected"; readonly reason: InboundRoutingRejectionReason }
  | { readonly status: "unparseable"; readonly code: InboundEmailParseErrorCode }
  | {
      readonly status: "accepted";
      /** `null` when the identity does not route to the inbox. */
      readonly message: InboundMessageSaveStatus | null;
      /** `null` when the identity has no notification destinations. */
      readonly notifications: NotificationOverallStatus | null;
      readonly destinationCount: number;
    };

export interface InboundEmailProcessor {
  process(message: InboundEmail): Promise<InboundEmailOutcome>;
}

export interface InboundRoutingPort {
  route(input: { recipient: string }): Promise<InboundRoutingDecision>;
}

export interface InboundMessage {
  eventId: string;
  userId: string;
  identityId: string;
  messageRetentionHours: number;
  receivedAt: Date;
  email: ParsedInboundEmail;
}

export type InboundMessageSaveStatus = "stored" | "duplicate";

export interface InboundMessagePort {
  /** `full` when the account has no room for the message, which is then not stored. */
  save(message: InboundMessage): Promise<InboundMessageSaveStatus | "full">;
}

export interface NotificationEvent {
  identityAddress: string;
  identityLabel: string;
  receivedAt: Date;
  sender?: string | null;
  subject?: string | null;
  verificationCode?: string | null;
}

export interface NotificationRequest extends NotificationEvent {
  eventId: string;
  identityId: string;
}

export type NotificationOverallStatus =
  | "succeeded"
  | "partially_failed"
  | "failed"
  | "deduplicated";

export interface InboundNotificationPort {
  send(
    event: NotificationRequest,
    destinations: readonly DestinationRecord[],
  ): Promise<{ status: NotificationOverallStatus }>;
}

/**
 * Sends one event to one destination. Resolves `null` on success, otherwise why it failed.
 * `delivery.id` is the notification attempt id; webhooks send it as `webhook-id`.
 */
export type DestinationNotifier = (
  event: NotificationRequest,
  destination: DestinationRecord,
  delivery: { id: string },
) => Promise<NotificationFailureCode | null>;
