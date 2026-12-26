import { countActiveSharedIdentities } from "#modules/identity/quota";
import {
  noSharedDomains,
  normalizeRequiredId,
  usageDay,
  type SharedDomainPolicy,
} from "@nymveil/core";
import type { Database } from "@nymveil/db";

import { INBOUND_METRIC, INBOUND_SHARED_METRIC, readUsage } from "./counter";

export interface UsageServiceOptions {
  maxInboundPerDay?: number | null;
  sharedDomains?: SharedDomainPolicy;
  now?: () => Date;
}

export function createUsageService(db: Database, options: UsageServiceOptions = {}) {
  const sharedDomains = options.sharedDomains ?? noSharedDomains;
  const now = options.now ?? (() => new Date());

  return {
    /** `limit: null` means unlimited. */
    async get(userId: string) {
      const ownerId = normalizeRequiredId(userId, "userId");
      const current = now();
      const { limits } = sharedDomains;
      const today = { userId: ownerId, period: usageDay(current) };
      const [inbound, identities, sharedInbound] = await Promise.all([
        readUsage(db, { ...today, metric: INBOUND_METRIC }),
        countActiveSharedIdentities(db, ownerId, sharedDomains, current),
        readUsage(db, { ...today, metric: INBOUND_SHARED_METRIC }),
      ]);
      return {
        inboundToday: { used: inbound, limit: options.maxInboundPerDay ?? null },
        sharedIdentities: { used: identities, limit: limits.maxActiveIdentities },
        sharedInboundToday: { used: sharedInbound, limit: limits.maxInboundPerDay },
        sharedMaxRetentionHours: limits.maxRetentionHours,
      };
    },
  };
}

export type UsageService = ReturnType<typeof createUsageService>;
