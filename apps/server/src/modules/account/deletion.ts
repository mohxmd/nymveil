import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";

import {
  deleteIdentities,
  hasOtherUsersAddresses,
  type MessageObjectBucket,
} from "#modules/identity/deletion";
import { domain, identity, type Database } from "@nymveil/db";

export interface AccountDeletionDependencies {
  db: Database;
  messageBucket: MessageObjectBucket;
}

/**
 * Removes what deleting the `user` row cannot: stored mail in R2, and identities, whose
 * domains can't be deleted while they exist. The remaining rows cascade from the user.
 */
export function createAccountDeletion({ db, messageBucket }: AccountDeletionDependencies) {
  return async (userId: string): Promise<void> => {
    if (await hasOtherUsersAddresses(db, userId, eq(domain.userId, userId))) {
      throw new APIError("CONFLICT", {
        code: "DOMAIN_IN_USE",
        message: "Other accounts have addresses on a domain you own.",
      });
    }
    await deleteIdentities(db, messageBucket, eq(identity.userId, userId));
  };
}
