import { and, asc, eq, inArray, or } from "drizzle-orm";

import type { DomainVerifier } from "#lib/dns";
import {
  normalizeHostname,
  normalizeRequiredId,
  isSharedDomain,
  noSharedDomains,
  normalizeVerificationToken,
  NymveilError,
  type DomainRecord,
  type SharedDomainPolicy,
} from "@nymveil/core";
import { domain, type Database } from "@nymveil/db";

import { generateDomainToken, hashDomainToken, verifyDomainToken } from "./tokens";

export interface DomainServiceOptions {
  verifier: DomainVerifier;
  now?: () => Date;
  generateToken?: () => string;
  sharedDomains?: SharedDomainPolicy;
}

export type ListedDomain = DomainRecord & { shared: boolean };

export interface DomainProvisioningResult {
  domain: ListedDomain;
  verificationToken: string;
}

const domainNotFound = () => new NymveilError("not_found", "The requested domain was not found.");

export function createDomainService(db: Database, options: DomainServiceOptions) {
  const now = options.now ?? (() => new Date());
  const nextToken = options.generateToken ?? generateDomainToken;
  const sharedDomains = options.sharedDomains ?? noSharedDomains;
  const withShared = (row: DomainRecord): ListedDomain => ({
    ...row,
    shared: isSharedDomain(row, sharedDomains),
  });

  async function getOwnedDomain(userId: string, domainId: string): Promise<DomainRecord> {
    const [row] = await db
      .select()
      .from(domain)
      .where(
        and(
          eq(domain.id, normalizeRequiredId(domainId, "domainId")),
          eq(domain.userId, normalizeRequiredId(userId, "userId")),
        ),
      )
      .limit(1);

    if (!row) throw domainNotFound();
    return row;
  }

  async function updateOwned(
    record: DomainRecord,
    values: Partial<typeof domain.$inferInsert>,
  ): Promise<DomainRecord> {
    const [updated] = await db
      .update(domain)
      .set(values)
      .where(and(eq(domain.id, record.id), eq(domain.userId, record.userId)))
      .returning();

    if (!updated) throw domainNotFound();
    return updated;
  }

  return {
    async create(userId: string, hostnameInput: string): Promise<DomainProvisioningResult> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const hostname = normalizeHostname(hostnameInput);
      const verificationToken = nextToken();
      const current = now();

      // The unique hostname index is the source of truth; no pre-check means no race window.
      const [created] = await db
        .insert(domain)
        .values({
          id: crypto.randomUUID(),
          userId: ownerId,
          hostname,
          status: "pending",
          verificationTokenHash: await hashDomainToken(verificationToken),
          verifiedAt: null,
          createdAt: current,
          updatedAt: current,
        })
        .onConflictDoNothing()
        .returning();

      if (!created) {
        throw new NymveilError("conflict", "That domain is already registered.");
      }

      return { domain: withShared(created), verificationToken };
    },

    /** The user's own domains plus every verified shared domain. */
    async list(userId: string): Promise<ListedDomain[]> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const shared = [...sharedDomains.hostnames];
      const rows = await db
        .select()
        .from(domain)
        .where(
          shared.length === 0
            ? eq(domain.userId, ownerId)
            : or(
                eq(domain.userId, ownerId),
                and(inArray(domain.hostname, shared), eq(domain.status, "verified")),
              ),
        )
        .orderBy(asc(domain.hostname), asc(domain.id));
      return rows.map(withShared);
    },

    async rotateToken(userId: string, domainId: string): Promise<DomainProvisioningResult> {
      const record = await getOwnedDomain(userId, domainId);

      if (record.status !== "pending") {
        throw new NymveilError(
          "invalid_state",
          "Only a pending domain can receive a new verification token.",
        );
      }

      const verificationToken = nextToken();
      const updated = await updateOwned(record, {
        verificationTokenHash: await hashDomainToken(verificationToken),
        updatedAt: now(),
      });

      return { domain: withShared(updated), verificationToken };
    },

    async verify(userId: string, domainId: string, token: string): Promise<ListedDomain> {
      const record = await getOwnedDomain(userId, domainId);

      if (record.status === "verified") return withShared(record);
      if (record.status === "revoked") {
        throw new NymveilError("invalid_state", "A revoked domain cannot be verified.");
      }

      // Check the stored hash first so a wrong token never triggers an outbound DNS lookup.
      const verificationToken = normalizeVerificationToken(token);
      const tokenMatches =
        record.verificationTokenHash !== null &&
        (await verifyDomainToken(verificationToken, record.verificationTokenHash));

      if (!tokenMatches) {
        throw new NymveilError("conflict", "The domain verification challenge is invalid.");
      }

      const check = await options.verifier(record.hostname, verificationToken);
      if (check === "unavailable") {
        throw new NymveilError("unavailable", "Domain verification is temporarily unavailable.");
      }
      if (check !== "verified") {
        throw new NymveilError("conflict", "The domain verification record was not found.");
      }

      const current = now();
      return withShared(
        await updateOwned(record, {
          status: "verified",
          verificationTokenHash: null,
          verifiedAt: current,
          updatedAt: current,
        }),
      );
    },
  };
}

export type DomainService = ReturnType<typeof createDomainService>;
