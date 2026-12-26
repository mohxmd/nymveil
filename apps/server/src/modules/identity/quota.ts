import { and, count, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";

import type { SharedDomainPolicy } from "@nymveil/core";
import { domain, identity, type Database } from "@nymveil/db";

/** Names `userId` chose on other people's shared domains, torched ones included. */
export async function countChosenSharedNames(
  db: Database,
  userId: string,
  policy: SharedDomainPolicy,
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(identity)
    .innerJoin(domain, eq(identity.domainId, domain.id))
    .where(
      and(
        eq(identity.userId, userId),
        eq(identity.nameChosen, true),
        inArray(domain.hostname, [...policy.hostnames]),
        ne(domain.userId, userId),
      ),
    );
  return row?.total ?? 0;
}

/** Active identities `userId` holds on other people's shared domains, the ones the quota counts. */
export async function countActiveSharedIdentities(
  db: Database,
  userId: string,
  policy: SharedDomainPolicy,
  now: Date,
): Promise<number> {
  if (policy.hostnames.size === 0) return 0;

  const [row] = await db
    .select({ total: count() })
    .from(identity)
    .innerJoin(domain, eq(identity.domainId, domain.id))
    .where(
      and(
        eq(identity.userId, userId),
        eq(identity.status, "active"),
        or(isNull(identity.expiresAt), gt(identity.expiresAt, now)),
        inArray(domain.hostname, [...policy.hostnames]),
        ne(domain.userId, userId),
      ),
    );
  return row?.total ?? 0;
}
