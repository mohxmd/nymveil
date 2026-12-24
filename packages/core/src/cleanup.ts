export const defaultCleanupPolicy = {
  batchSize: 100,
  expiredIdentityRetentionMs: 30 * 24 * 60 * 60 * 1000,
  expiredApiKeyRetentionMs: 30 * 24 * 60 * 60 * 1000,
  unusedOauthClientRetentionMs: 30 * 24 * 60 * 60 * 1000,
  usageCounterRetentionMs: 35 * 24 * 60 * 60 * 1000,
  notificationRetentionMs: 30 * 24 * 60 * 60 * 1000,
} as const;

export type CleanupPolicy = {
  [Key in keyof typeof defaultCleanupPolicy]: number;
};

export interface CleanupRunResult {
  expiredIdentityCount: number;
  deletedIdentityCount: number;
  deletedNotificationAttemptCount: number;
  deletedMessageCount: number;
  deletedApiKeyCount: number;
  deletedRefreshTokenCount: number;
  deletedOauthClientCount: number;
  deletedUsageCounterCount: number;
}

export function resolveCleanupPolicy(overrides?: Partial<CleanupPolicy>): CleanupPolicy {
  const policy: CleanupPolicy = { ...defaultCleanupPolicy, ...overrides };

  for (const value of Object.values(policy)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new TypeError("Cleanup policy values must be non-negative safe integers.");
    }
  }

  if (policy.batchSize === 0) {
    throw new TypeError("Cleanup policy batchSize must be greater than zero.");
  }

  return policy;
}
