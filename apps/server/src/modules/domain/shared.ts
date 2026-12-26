import { normalizeHostname, type SharedDomainLimits, type SharedDomainPolicy } from "@nymveil/core";

export interface SharedDomainEnv {
  SHARED_MAIL_DOMAINS?: string;
  SHARED_MAX_IDENTITIES?: string;
  SHARED_MAX_CHOSEN_NAMES?: string;
  SHARED_MAX_INBOUND_PER_DAY?: string;
  SHARED_MAX_RETENTION_HOURS?: string;
}

function parseLimit(name: string, value: string | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    // Fail at startup: a typo must not silently make a limit unlimited.
    throw new TypeError(`${name} must be a positive whole number or empty for unlimited.`);
  }
  return parsed;
}

/** Reads the shared-domain config. Empty values mean no shared domains and no limits. */
export function parseSharedDomainPolicy(env: SharedDomainEnv): SharedDomainPolicy {
  const hostnames = (env.SHARED_MAIL_DOMAINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map(normalizeHostname);

  const limits: SharedDomainLimits = {
    maxActiveIdentities: parseLimit("SHARED_MAX_IDENTITIES", env.SHARED_MAX_IDENTITIES),
    maxChosenNames: parseLimit("SHARED_MAX_CHOSEN_NAMES", env.SHARED_MAX_CHOSEN_NAMES),
    maxInboundPerDay: parseLimit("SHARED_MAX_INBOUND_PER_DAY", env.SHARED_MAX_INBOUND_PER_DAY),
    maxRetentionHours: parseLimit("SHARED_MAX_RETENTION_HOURS", env.SHARED_MAX_RETENTION_HOURS),
  };
  return { hostnames: new Set(hostnames), limits };
}
