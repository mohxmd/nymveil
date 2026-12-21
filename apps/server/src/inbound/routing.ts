import { eq } from "drizzle-orm";

import { decideInboundRoute, normalizeAddress, type InboundRoutingDecision } from "@nymveil/core";
import { destination, domain, identity, identityDestination, type Database } from "@nymveil/db";

export interface InboundRoutingPort {
  route(input: { recipient: string }): Promise<InboundRoutingDecision>;
}

/** Loads the recipient's identity, domain, and destinations, then lets core decide. */
export function createInboundRouting(
  db: Database,
  now: () => Date = () => new Date(),
): InboundRoutingPort {
  return {
    async route({ recipient }) {
      let address: string;
      try {
        address = normalizeAddress(recipient);
      } catch {
        return { accepted: false, reason: "invalid_recipient" };
      }

      const [targetIdentity] = await db
        .select()
        .from(identity)
        .where(eq(identity.address, address))
        .limit(1);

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

      return decideInboundRoute({
        identity: targetIdentity,
        domain: parentDomain[0] ?? null,
        routes,
        destinations: userDestinations,
        now: now(),
      });
    },
  };
}
