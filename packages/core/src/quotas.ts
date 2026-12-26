import { NymveilError } from "./errors";
import type { DomainRecord } from "./types";

/** `null` means unlimited, which is what a self-hosted copy uses by default. */
export interface SharedDomainLimits {
  maxActiveIdentities: number | null;
  maxChosenNames: number | null;
  maxInboundPerDay: number | null;
  maxRetentionHours: number | null;
}

/**
 * Shared domains are ordinary verified domains, owned by the operator, whose hostname
 * the operator lists in config. Anyone may create identities on them, within limits;
 * the owner is never limited on their own domain.
 */
export interface SharedDomainPolicy {
  hostnames: ReadonlySet<string>;
  limits: SharedDomainLimits;
}

export const unlimitedSharedDomainLimits: SharedDomainLimits = {
  maxActiveIdentities: null,
  maxChosenNames: null,
  maxInboundPerDay: null,
  maxRetentionHours: null,
};

export const noSharedDomains: SharedDomainPolicy = {
  hostnames: new Set(),
  limits: unlimitedSharedDomainLimits,
};

type DomainAccess = Pick<DomainRecord, "hostname" | "userId" | "status">;

export function isSharedDomain(domain: Pick<DomainRecord, "hostname">, policy: SharedDomainPolicy) {
  return policy.hostnames.has(domain.hostname);
}

/** True when `userId` uses someone else's shared domain, so the shared limits apply. */
export function isLimitedSharedUse(
  domain: DomainAccess,
  userId: string,
  policy: SharedDomainPolicy,
): boolean {
  return domain.userId !== userId && isSharedDomain(domain, policy);
}

export function canUseDomain(
  domain: DomainAccess,
  userId: string,
  policy: SharedDomainPolicy,
): boolean {
  return (
    domain.status === "verified" && (domain.userId === userId || isSharedDomain(domain, policy))
  );
}

export function checkSharedIdentityQuota(activeCount: number, limits: SharedDomainLimits): void {
  if (limits.maxActiveIdentities !== null && activeCount >= limits.maxActiveIdentities) {
    throw new NymveilError(
      "quota_exceeded",
      `You can have at most ${limits.maxActiveIdentities} active identities on shared domains. Torch one or use your own domain.`,
    );
  }
}

/** Torched names count too: they stay taken, so torching must not free a slot for the next one. */
export function checkSharedNameQuota(chosenCount: number, limits: SharedDomainLimits): void {
  if (limits.maxChosenNames !== null && chosenCount >= limits.maxChosenNames) {
    throw new NymveilError(
      "quota_exceeded",
      `You can choose at most ${limits.maxChosenNames} names on shared domains, including torched ones. Leave the name empty for a random one, or use your own domain.`,
    );
  }
}

/**
 * Retention on a shared domain: a requested value over the cap is refused rather than
 * silently shortened, and the default is lowered to the cap.
 */
export function resolveSharedRetentionHours(
  requested: number | undefined,
  fallback: number,
  limits: SharedDomainLimits,
): number {
  const cap = limits.maxRetentionHours;
  if (cap === null) return requested ?? fallback;
  if (requested !== undefined && requested > cap) {
    throw new NymveilError(
      "quota_exceeded",
      `Mail on shared domains can be kept for at most ${cap} hours.`,
    );
  }
  return requested ?? Math.min(fallback, cap);
}

export function isOverDailyLimit(count: number, limit: number | null): boolean {
  return limit !== null && count > limit;
}

/** The UTC day a usage counter belongs to, e.g. `2026-12-22`. Limits reset at midnight UTC. */
export function usageDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}
