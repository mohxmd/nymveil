import { countActiveSharedIdentities } from "#modules/identity/quota";
import {
  noSharedDomains,
  normalizeRequiredId,
  usageDay,
  type SharedDomainPolicy,
} from "@nymveil/core";
import type { Database } from "@nymveil/db";

import { INBOUND_SHARED_METRIC, readUsage } from "./counter";

export interface UsageServiceOptions {
  sharedDomains?: SharedDomainPolicy;
  now?: () => Date;
}

export function createUsageService(db: Database, options: UsageServiceOptions = {}) {
  const sharedDomains = options.sharedDomains ?? noSharedDomains;
  const now = options.now ?? (() => new Date());

  return {
    /** Shared-domain usage against its limits; `limit: null` means unlimited. */
    async get(userId: string) {
      const ownerId = normalizeRequiredId(userId, "userId");
      const current = now();
      const { limits } = sharedDomains;
      const [identities, inboundToday] = await Promise.all([
        countActiveSharedIdentities(db, ownerId, sharedDomains, current),
        readUsage(db, {
          userId: ownerId,
          metric: INBOUND_SHARED_METRIC,
          period: usageDay(current),
        }),
      ]);
      return {
        sharedIdentities: { used: identities, limit: limits.maxActiveIdentities },
        sharedInboundToday: { used: inboundToday, limit: limits.maxInboundPerDay },
        sharedMaxRetentionHours: limits.maxRetentionHours,
      };
    },
  };
}

export type UsageService = ReturnType<typeof createUsageService>;
