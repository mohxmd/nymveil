import { APIError } from "better-auth/api";
import { and, asc, eq, gt, ne } from "drizzle-orm";

import { retireAddresses } from "#modules/identity/retired";
import { domain, identity, message, type Database } from "@nymveil/db";

/** R2 deletes at most 1000 objects per call. */
const MAX_OBJECTS_PER_DELETE = 1000;

export interface AccountDeletionDependencies {
  db: Database;
  messageBucket: { delete(keys: string[]): Promise<void> };
}

/**
 * Removes what deleting the `user` row cannot: stored mail in R2, and identities, whose
 * domains can't be deleted while they exist. The remaining rows cascade from the user.
 */
export function createAccountDeletion({ db, messageBucket }: AccountDeletionDependencies) {
  return async (userId: string): Promise<void> => {
    const [foreignIdentity] = await db
      .select({ id: identity.id })
      .from(identity)
      .innerJoin(domain, eq(domain.id, identity.domainId))
      .where(and(eq(domain.userId, userId), ne(identity.userId, userId)))
      .limit(1);
    if (foreignIdentity) {
      throw new APIError("CONFLICT", {
        code: "DOMAIN_IN_USE",
        message: "Other accounts have addresses on a domain you own.",
      });
    }

    // Objects before rows: if this fails halfway, the rows are still there for a retry.
    let lastId = "";
    for (;;) {
      const page = await db
        .select({ id: message.id, storageKey: message.storageKey })
        .from(message)
        .where(and(eq(message.userId, userId), gt(message.id, lastId)))
        .orderBy(asc(message.id))
        .limit(MAX_OBJECTS_PER_DELETE);
      const last = page.at(-1);
      if (!last) break;

      await messageBucket.delete(page.map((row) => row.storageKey));
      lastId = last.id;
    }

    await retireAddresses(db, eq(identity.userId, userId));
    await db.delete(identity).where(eq(identity.userId, userId));
  };
}
