import { and, eq, isNull, lte, or } from "drizzle-orm";

import { LAST_USED_RESOLUTION_MS } from "#lib/last-used";
import { INBOUND_SHARED_METRIC, incrementUsage } from "#modules/usage/counter";
import {
  decideInboundRoute,
  isLimitedSharedUse,
  isOverDailyLimit,
  noSharedDomains,
  normalizeAddress,
  usageDay,
  type SharedDomainPolicy,
} from "@nymveil/core";
import { destination, domain, identity, identityDestination, type Database } from "@nymveil/db";

import type { InboundRoutingPort } from "./types";

export interface InboundRoutingOptions {
  now?: () => Date;
  sharedDomains?: SharedDomainPolicy;
}

/**
 * Loads the recipient's identity, domain, and destinations, then lets core decide.
 * Accepted mail on someone else's shared domain counts toward the daily limit.
 */
export function createInboundRouting(
  db: Database,
  { now = () => new Date(), sharedDomains = noSharedDomains }: InboundRoutingOptions = {},
): InboundRoutingPort {
  async function recordMail(hostname: string, current: Date): Promise<void> {
    const outdated = new Date(current.getTime() - LAST_USED_RESOLUTION_MS);
    await db
      .update(domain)
      .set({ lastMailAt: current })
      .where(
        and(
          eq(domain.hostname, hostname),
          eq(domain.status, "verified"),
          or(isNull(domain.lastMailAt), lte(domain.lastMailAt, outdated)),
        ),
      );
  }

  return {
    async route({ recipient }) {
      let address: string;
      try {
        address = normalizeAddress(recipient);
      } catch {
        return { accepted: false, reason: "invalid_recipient" };
      }

      const current = now();
      const [[targetIdentity]] = await Promise.all([
        db.select().from(identity).where(eq(identity.address, address)).limit(1),
        // Also for unknown addresses: any mail shows the owner that the domain is set up.
        recordMail(address.slice(address.lastIndexOf("@") + 1), current),
      ]);

      if (!targetIdentity) {
        return { accepted: false, reason: "identity_not_found" };
      }

      const [parentDomain, routes, userDestinations] = await Promise.all([
        db.select().from(domain).where(eq(domain.id, targetIdentity.domainId)).limit(1),
        db
          .select()
          .from(identityDestination)
          .where(eq(identityDestination.identityId, targetIdentity.id)),
        db.select().from(destination).where(eq(destination.userId, targetIdentity.userId)),
      ]);

      const targetDomain = parentDomain[0] ?? null;
      const decision = decideInboundRoute({
        identity: targetIdentity,
        domain: targetDomain,
        routes,
        destinations: userDestinations,
        sharedDomains,
        now: current,
      });

      const limit = sharedDomains.limits.maxInboundPerDay;
      if (
        decision.accepted &&
        limit !== null &&
        targetDomain &&
        isLimitedSharedUse(targetDomain, targetIdentity.userId, sharedDomains)
      ) {
        const total = await incrementUsage(db, {
          userId: targetIdentity.userId,
          metric: INBOUND_SHARED_METRIC,
          period: usageDay(current),
          now: current,
        });
        if (isOverDailyLimit(total, limit)) {
          return { accepted: false, reason: "quota_exceeded" };
        }
      }
      return decision;
    },
  };
}
