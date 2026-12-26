import { and, asc, eq, gt, ne, type SQL } from "drizzle-orm";

import { domain, identity, message, type Database } from "@nymveil/db";

import { retireAddresses } from "./retired";

/** R2 deletes at most 1000 objects per call. */
const MAX_OBJECTS_PER_DELETE = 1000;

/** The part of an R2 bucket that deletion needs; `R2Bucket` satisfies it. */
export interface MessageObjectBucket {
  delete(keys: string[]): Promise<void>;
}

/** Whether anyone but `userId` has an address on the matching domains. */
export async function hasOtherUsersAddresses(
  db: Database,
  userId: string,
  domains: SQL,
): Promise<boolean> {
  const [row] = await db
    .select({ id: identity.id })
    .from(identity)
    .innerJoin(domain, eq(domain.id, identity.domainId))
    .where(and(domains, ne(identity.userId, userId)))
    .limit(1);
  return row !== undefined;
}

/** Deletes the matching identities and all their mail. */
export async function deleteIdentities(
  db: Database,
  messageBucket: MessageObjectBucket,
  matching: SQL,
): Promise<void> {
  // Objects before rows: if this fails halfway, the rows are still there for a retry.
  let lastId = "";
  for (;;) {
    const page = await db
      .select({ id: message.id, storageKey: message.storageKey })
      .from(message)
      .innerJoin(identity, eq(identity.id, message.identityId))
      .where(and(matching, gt(message.id, lastId)))
      .orderBy(asc(message.id))
      .limit(MAX_OBJECTS_PER_DELETE);
    const last = page.at(-1);
    if (!last) break;

    await messageBucket.delete(page.map((row) => row.storageKey));
    lastId = last.id;
  }

  await retireAddresses(db, matching);
  await db.delete(identity).where(matching);
}
