import { and, eq, isNull, lte, or } from "drizzle-orm";

import { LAST_USED_RESOLUTION_MS } from "#lib/last-used";
import { INBOUND_METRIC, INBOUND_SHARED_METRIC, incrementUsage } from "#modules/usage/counter";
import {
  decideInboundRoute,
  isLimitedSharedUse,
  isOverDailyLimit,
  noSharedDomains,
  normalizeAddress,
  usageDay,
  type SharedDomainPolicy,
} from "@nymveil/core";
import {
  destination,
  domain,
  identity,
  identityDestination,
  user,
  type Database,
} from "@nymveil/db";

import type { InboundRoutingPort } from "./types";

export interface InboundRoutingOptions {
  now?: () => Date;
  /** For each account, on all its domains together. `null` means unlimited. */
  maxInboundPerDay?: number | null;
  sharedDomains?: SharedDomainPolicy;
}

/**
 * Loads the recipient's identity, domain, and destinations, then lets core decide.
 * Accepted mail counts toward the account's daily limits.
 */
export function createInboundRouting(
  db: Database,
  {
    now = () => new Date(),
    maxInboundPerDay = null,
    sharedDomains = noSharedDomains,
  }: InboundRoutingOptions = {},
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

  async function exceedsLimit(userId: string, metric: string, limit: number | null, current: Date) {
    if (limit === null) return false;
    const total = await incrementUsage(db, {
      userId,
      metric,
      period: usageDay(current),
      now: current,
    });
    return isOverDailyLimit(total, limit);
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
      const [[target]] = await Promise.all([
        db
          .select({ identity, blockedAt: user.blockedAt })
          .from(identity)
          .innerJoin(user, eq(user.id, identity.userId))
          .where(eq(identity.address, address))
          .limit(1),
        // Also for unknown addresses: any mail shows the owner that the domain is set up.
        recordMail(address.slice(address.lastIndexOf("@") + 1), current),
      ]);

      if (!target) {
        return { accepted: false, reason: "identity_not_found" };
      }
      const targetIdentity = target.identity;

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
        ownerBlocked: target.blockedAt !== null,
        identity: targetIdentity,
        domain: targetDomain,
        routes,
        destinations: userDestinations,
        sharedDomains,
        now: current,
      });

      if (!decision.accepted) return decision;

      const { userId } = targetIdentity;
      const shared = targetDomain && isLimitedSharedUse(targetDomain, userId, sharedDomains);
      // The shared limit goes first: a flood it stops must not use up the account's own limit.
      const refused =
        (shared &&
          (await exceedsLimit(
            userId,
            INBOUND_SHARED_METRIC,
            sharedDomains.limits.maxInboundPerDay,
            current,
          ))) ||
        (await exceedsLimit(userId, INBOUND_METRIC, maxInboundPerDay, current));
      return refused ? { accepted: false, reason: "quota_exceeded" } : decision;
    },
  };
}
