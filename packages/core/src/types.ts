export const identityStatuses = ["active", "expired", "torched"] as const;
export type IdentityStatus = (typeof identityStatuses)[number];

export const domainStatuses = ["pending", "verified", "revoked"] as const;
export type DomainStatus = (typeof domainStatuses)[number];

export const builtInDestinationProviders = ["dashboard", "discord", "telegram"] as const;
export type BuiltInDestinationProvider = (typeof builtInDestinationProviders)[number];

/** Open string union so future adapters do not require core type rewrites. */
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
