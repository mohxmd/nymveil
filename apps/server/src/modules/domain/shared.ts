import { parseLimit } from "#lib/limits";
import { normalizeHostname, type SharedDomainLimits, type SharedDomainPolicy } from "@nymveil/core";

export interface SharedDomainEnv {
  SHARED_MAIL_DOMAINS?: string;
  SHARED_MAX_IDENTITIES?: string;
  SHARED_MAX_CHOSEN_NAMES?: string;
  SHARED_MAX_INBOUND_PER_DAY?: string;
  SHARED_MAX_RETENTION_HOURS?: string;
}

export function parseHostnames(value = ""): Set<string> {
  return new Set(
    value
      .split(",")
      .map((hostname) => hostname.trim())
      .filter(Boolean)
      .map(normalizeHostname),
  );
}

/** Reads the shared-domain config. Empty values mean no shared domains and no limits. */
export function parseSharedDomainPolicy(env: SharedDomainEnv): SharedDomainPolicy {
  const limits: SharedDomainLimits = {
    maxActiveIdentities: parseLimit("SHARED_MAX_IDENTITIES", env.SHARED_MAX_IDENTITIES),
    maxChosenNames: parseLimit("SHARED_MAX_CHOSEN_NAMES", env.SHARED_MAX_CHOSEN_NAMES),
    maxInboundPerDay: parseLimit("SHARED_MAX_INBOUND_PER_DAY", env.SHARED_MAX_INBOUND_PER_DAY),
    maxRetentionHours: parseLimit("SHARED_MAX_RETENTION_HOURS", env.SHARED_MAX_RETENTION_HOURS),
  };
  return { hostnames: parseHostnames(env.SHARED_MAIL_DOMAINS), limits };
}
