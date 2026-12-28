import { and, asc, eq, inArray, or } from "drizzle-orm";

import { verificationRecordName, type TxtResolver } from "#lib/dns";
import { createSecretKey, hashSecretKey, isSecretKey } from "#lib/secret-key";
import {
  deleteIdentities,
  hasOtherUsersAddresses,
  type MessageObjectBucket,
} from "#modules/identity/deletion";
import {
  normalizeHostname,
  normalizeRequiredId,
  isSharedDomain,
  noSharedDomains,
  NymveilError,
  type DomainRecord,
  type SharedDomainPolicy,
} from "@nymveil/core";
import { domain, identity, type Database } from "@nymveil/db";

import type { ExistingRule, MailRouting } from "./cloudflare";
import { generateDomainToken, hashDomainToken, verifyDomainToken } from "./tokens";

export interface DomainServiceOptions {
  resolveTxt: TxtResolver;
  routeMail: MailRouting;
  messageBucket: MessageObjectBucket;
  now?: () => Date;
  generateToken?: () => string;
  sharedDomains?: SharedDomainPolicy;
}

export type ListedDomain = DomainRecord & {
  shared: boolean;
  hasForwardingKey: boolean;
  connectedAt: Date | null;
  /** When mail for any address on the domain last arrived, to within a few minutes. */
  lastMailAt: Date | null;
};

type DomainRow = typeof domain.$inferSelect;

export interface DomainProvisioningResult {
  domain: ListedDomain;
  verificationToken: string;
}

const FORWARDING_KEY_PREFIX = "nvf_";

const domainNotFound = () => new NymveilError("not_found", "The requested domain was not found.");

export function createDomainService(db: Database, options: DomainServiceOptions) {
  const now = options.now ?? (() => new Date());
  const nextToken = options.generateToken ?? generateDomainToken;
  const sharedDomains = options.sharedDomains ?? noSharedDomains;
  const toListed = ({ forwardingKeyHash, ...row }: DomainRow): ListedDomain => ({
    ...row,
    shared: isSharedDomain(row, sharedDomains),
    hasForwardingKey: forwardingKeyHash !== null,
  });

  async function getOwnedDomain(userId: string, domainId: string): Promise<DomainRow> {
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
    record: DomainRow,
    values: Partial<typeof domain.$inferInsert>,
  ): Promise<DomainRow> {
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

      return { domain: toListed(created), verificationToken };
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
      return rows.map(toListed);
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

      return { domain: toListed(updated), verificationToken };
    },

    async verify(userId: string, domainId: string): Promise<ListedDomain> {
      const record = await getOwnedDomain(userId, domainId);

      if (record.status === "verified") return toListed(record);
      if (record.status === "revoked") {
        throw new NymveilError("invalid_state", "A revoked domain cannot be verified.");
      }

      const values = await options.resolveTxt(verificationRecordName(record.hostname));
      if (values === null) {
        throw new NymveilError("unavailable", "Domain verification is temporarily unavailable.");
      }

      const { verificationTokenHash } = record;
      const checks = await Promise.all(
        values.map((value) =>
          verificationTokenHash ? verifyDomainToken(value, verificationTokenHash) : false,
        ),
      );
      if (!checks.includes(true)) {
        throw new NymveilError("conflict", "The domain verification record was not found.");
      }

      const current = now();
      return toListed(
        await updateOwned(record, {
          status: "verified",
          verificationTokenHash: null,
          verifiedAt: current,
          updatedAt: current,
        }),
      );
    },

    /**
     * Verifies the domain and routes its mail here with the owner's Cloudflare token. Changes
     * nothing and returns the rule that would be replaced, unless `replaceRule` allows it.
     */
    async connect(
      userId: string,
      domainId: string,
      request: { token: string; replaceRule: boolean },
    ): Promise<ExistingRule | null> {
      const record = await getOwnedDomain(userId, domainId);
      if (record.status === "revoked") {
        throw new NymveilError("invalid_state", "A revoked domain cannot be connected.");
      }

      const existing = await options.routeMail({ ...request, hostname: record.hostname });
      if (existing) return existing;

      const current = now();
      await updateOwned(record, {
        status: "verified",
        verificationTokenHash: null,
        verifiedAt: record.verifiedAt ?? current,
        connectedAt: current,
        updatedAt: current,
      });
      return null;
    },

    /** Deletes the domain with its addresses, torched ones included, and all their mail. */
    async delete(userId: string, domainId: string): Promise<void> {
      const record = await getOwnedDomain(userId, domainId);
      if (await hasOtherUsersAddresses(db, record.userId, eq(domain.id, record.id))) {
        throw new NymveilError("conflict", "Other accounts have addresses on this domain.");
      }

      // Stops mail and new addresses first. If the rest fails, deleting again finishes it.
      await updateOwned(record, {
        status: "revoked",
        forwardingKeyHash: null,
        updatedAt: now(),
      });
      await deleteIdentities(db, options.messageBucket, eq(identity.domainId, record.id));
      await db.delete(domain).where(eq(domain.id, record.id));
    },

    /** Replaces any earlier key, which stops working at once. The key is shown only here. */
    async createForwardingKey(userId: string, domainId: string): Promise<string> {
      const record = await getOwnedDomain(userId, domainId);
      if (record.status !== "verified") {
        throw new NymveilError("invalid_state", "Verify the domain first.");
      }

      const key = createSecretKey(FORWARDING_KEY_PREFIX);
      await updateOwned(record, { forwardingKeyHash: await hashSecretKey(key), updatedAt: now() });
      return key;
    },

    async deleteForwardingKey(userId: string, domainId: string): Promise<void> {
      const record = await getOwnedDomain(userId, domainId);
      await updateOwned(record, { forwardingKeyHash: null, updatedAt: now() });
    },

    /** The only domain that the key may deliver mail for, or `null` for an unknown key. */
    async findByForwardingKey(key: string): Promise<DomainRecord | null> {
      if (!isSecretKey(FORWARDING_KEY_PREFIX, key)) return null;

      const [row] = await db
        .select()
        .from(domain)
        .where(
          and(
            eq(domain.forwardingKeyHash, await hashSecretKey(key)),
            eq(domain.status, "verified"),
          ),
        )
        .limit(1);
      return row ?? null;
    },
  };
}

export type DomainService = ReturnType<typeof createDomainService>;
