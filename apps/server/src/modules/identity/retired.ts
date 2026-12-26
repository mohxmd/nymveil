import { and, eq, ne, type SQL } from "drizzle-orm";

import { encodeBase64Url, sha256 } from "#lib/crypto";
import { domain, identity, retiredAddress, type Database } from "@nymveil/db";

// Each row binds two values, and D1 accepts at most 100 per query.
const ROWS_PER_INSERT = 50;

const hashAddress = async (address: string) => encodeBase64Url(await sha256(address));

export async function isAddressRetired(db: Database, address: string): Promise<boolean> {
  const [row] = await db
    .select({ addressHash: retiredAddress.addressHash })
    .from(retiredAddress)
    .where(eq(retiredAddress.addressHash, await hashAddress(address)));
  return row !== undefined;
}

/**
 * Call before deleting identities. Keeps the names that were chosen on someone else's domain
 * from being given to another person. Random names never come up again by themselves.
 */
export async function retireAddresses(db: Database, deleting: SQL): Promise<void> {
  const rows = await db
    .select({ address: identity.address })
    .from(identity)
    .innerJoin(domain, eq(domain.id, identity.domainId))
    .where(and(deleting, eq(identity.nameChosen, true), ne(domain.userId, identity.userId)));

  const values = await Promise.all(
    rows.map(async ({ address }) => ({ addressHash: await hashAddress(address) })),
  );
  for (let start = 0; start < values.length; start += ROWS_PER_INSERT) {
    await db
      .insert(retiredAddress)
      .values(values.slice(start, start + ROWS_PER_INSERT))
      .onConflictDoNothing();
  }
}
