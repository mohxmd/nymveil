import { eq, type SQL } from "drizzle-orm";

import { normalizeRequiredId, type Caller } from "@nymveil/core";
import { identity } from "@nymveil/db";

/**
 * The owner check for identities, narrowed to the key's own identities for `own`-scoped
 * API keys. Shared by every module that reaches mail through an identity.
 */
export function identitiesVisibleTo(caller: Caller): SQL[] {
  const conditions = [eq(identity.userId, normalizeRequiredId(caller.userId, "userId"))];
  if (caller.ownIdentitiesOnly) {
    // An empty id fails validation, so a scoped caller without a key sees nothing.
    conditions.push(
      eq(identity.createdByApiKeyId, normalizeRequiredId(caller.apiKeyId ?? "", "apiKeyId")),
    );
  }
  return conditions;
}
