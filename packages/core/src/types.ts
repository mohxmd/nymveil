export const identityStatuses = ["active", "expired", "torched"] as const;
export type IdentityStatus = (typeof identityStatuses)[number];

export const domainStatuses = ["pending", "verified", "revoked"] as const;
export type DomainStatus = (typeof domainStatuses)[number];

export const builtInDestinationProviders = ["dashboard", "discord", "telegram"] as const;
export type BuiltInDestinationProvider = (typeof builtInDestinationProviders)[number];

/** Open string union so future adapters do not require core type rewrites. */
export type DestinationProvider = BuiltInDestinationProvider | (string & {});

export const deliveryAttemptStatuses = ["pending", "succeeded", "failed"] as const;
export type DeliveryAttemptStatus = (typeof deliveryAttemptStatuses)[number];

export const deliveryFailureCodes = [
  "configuration_error",
  "provider_rejected",
  "provider_rate_limited",
  "provider_timeout",
  "provider_unavailable",
  "transport_error",
  "unknown",
] as const;
export type DeliveryFailureCode = (typeof deliveryFailureCodes)[number];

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
  createdAt: Date;
  updatedAt: Date;
}

export interface IdentityDestinationRecord {
  identityId: string;
  destinationId: string;
  createdAt: Date;
}

export interface DeliveryAttemptRecord {
  id: string;
  deliveryKey: string;
  userId: string;
  identityId: string;
  destinationId: string;
  provider: DestinationProvider;
  status: DeliveryAttemptStatus;
  attemptedAt: Date;
  completedAt: Date | null;
  errorCode: DeliveryFailureCode | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InboundEmail {
  readonly from: string;
  readonly to: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly messageId: string | null;
  readonly raw: AsyncIterable<Uint8Array>;
  readonly rawSize: number;
}

export interface InboundEmailAttachment {
  readonly filename: string | null;
  readonly mimeType: string;
  readonly disposition: "attachment" | "inline" | null;
  readonly contentId: string | null;
  readonly size: number;
}

export interface ParsedInboundEmail {
  readonly from: string;
  readonly to: string;
  readonly subject: string | null;
  readonly text: string | null;
  readonly html: string | null;
  readonly messageId: string | null;
  readonly date: string | null;
  readonly attachments: readonly InboundEmailAttachment[];
}

export interface InboundEmailProcessor {
  process(message: InboundEmail): void | Promise<void>;
}
