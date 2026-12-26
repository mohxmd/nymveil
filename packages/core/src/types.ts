import type { DeliveryProblem } from "./sending";
import type { VerificationDetails } from "./verification";

export const identityStatuses = ["active", "expired", "torched"] as const;
export type IdentityStatus = (typeof identityStatuses)[number];

export const domainStatuses = ["pending", "verified", "revoked"] as const;
export type DomainStatus = (typeof domainStatuses)[number];

export const builtInDestinationProviders = ["inbox", "discord", "telegram", "webhook"] as const;
export type BuiltInDestinationProvider = (typeof builtInDestinationProviders)[number];

/** Open, so adding a provider needs no change here. */
export type DestinationProvider = BuiltInDestinationProvider | (string & {});

export const notificationAttemptStatuses = ["pending", "succeeded", "failed"] as const;
export type NotificationAttemptStatus = (typeof notificationAttemptStatuses)[number];

export const notificationFailureCodes = [
  "configuration_error",
  "provider_rejected",
  "provider_rate_limited",
  "provider_timeout",
  "provider_unavailable",
  "transport_error",
  "unknown",
] as const;
export type NotificationFailureCode = (typeof notificationFailureCodes)[number];

export interface DomainRecord {
  id: string;
  userId: string;
  hostname: string;
  status: DomainStatus;
  verificationTokenHash: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IdentityRecord {
  id: string;
  userId: string;
  domainId: string;
  localPart: string;
  address: string;
  label: string;
  status: IdentityStatus;
  expiresAt: Date | null;
  torchedAt: Date | null;
  /** The API key that created it, if any; `own`-scoped keys only see these. */
  createdByApiKeyId: string | null;
  /** The connected app that created it, if any, as its OAuth client id. */
  createdByClientId: string | null;
  /** What that key or app was called at the time. Apps choose their own name. */
  createdByName: string | null;
  /** How long received mail is kept before cleanup deletes it. */
  messageRetentionHours: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DestinationRecord {
  id: string;
  userId: string;
  provider: DestinationProvider;
  label: string;
  /** Non-secret target identifier (for example a Telegram chat id); never credentials. */
  targetRef: string | null;
  enabled: boolean;
  /** Opt-in: puts the one-time code in the notification, which sends it to the provider. */
  includeVerificationCode: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IdentityDestinationRecord {
  identityId: string;
  destinationId: string;
  createdAt: Date;
}

export interface NotificationAttemptRecord {
  id: string;
  notificationKey: string;
  userId: string;
  identityId: string;
  destinationId: string;
  provider: DestinationProvider;
  status: NotificationAttemptStatus;
  attemptedAt: Date;
  completedAt: Date | null;
  errorCode: NotificationFailureCode | null;
  createdAt: Date;
  updatedAt: Date;
}

export const messageDirections = ["inbound", "outbound"] as const;
export type MessageDirection = (typeof messageDirections)[number];

/** Message metadata. The full email lives encrypted in object storage under `storageKey`. */
export interface MessageRecord {
  id: string;
  userId: string;
  identityId: string;
  direction: MessageDirection;
  /** Unique per message and identity, so a retried event is stored once. */
  dedupeKey: string;
  /** RFC 5322 `Message-ID` and `In-Reply-To`, kept so replies can thread. */
  rfcMessageId: string | null;
  inReplyTo: string | null;
  fromAddress: string;
  toAddresses: string[];
  subject: string | null;
  preview: string | null;
  sizeBytes: number;
  attachmentCount: number;
  storageKey: string;
  /** `null` on an outbound message means that nobody knows if it left. */
  sentAt: Date | null;
  /** The provider's id for a sent email, which its delivery reports carry. */
  providerMessageId: string | null;
  deliveryProblem: DeliveryProblem | null;
  readAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageAttachmentInfo {
  /** Position in the message; downloads address the attachment by it. */
  index: number;
  filename: string | null;
  mimeType: string;
  sizeBytes: number;
  inline: boolean;
}

/** A message's readable content, produced on read from the encrypted original. */
export interface MessageContent {
  text: string | null;
  /** Sanitized HTML; clients must still render it sandboxed. */
  html: string | null;
  blockedRemoteContent: number;
  verification: VerificationDetails;
  attachments: MessageAttachmentInfo[];
}

/** `all`: everything the user can reach. `own`: only identities (and their mail) the key created. */
export const apiKeyScopes = ["all", "own"] as const;
export type ApiKeyScope = (typeof apiKeyScopes)[number];

export interface ApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  /** The first characters of the key, kept so users can tell keys apart. Not secret. */
  start: string;
  /** SHA-256 of the full key. The key itself is shown once and never stored. */
  keyHash: string;
  scope: ApiKeyScope;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Who is making a request: a signed-in user, or one of their API keys. */
export interface Caller {
  userId: string;
  apiKeyId: string | null;
  /** OAuth client id of the connected app that is calling, if any. */
  clientId: string | null;
  /** True for `own`-scoped keys and apps: only identities they created are visible. */
  ownIdentitiesOnly: boolean;
}

export function isAgent(caller: Caller): boolean {
  return caller.apiKeyId !== null || caller.clientId !== null;
}

export function sessionCaller(userId: string): Caller {
  return { userId, apiKeyId: null, clientId: null, ownIdentitiesOnly: false };
}
