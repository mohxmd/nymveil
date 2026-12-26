import { and, desc, eq, lte, ne, sql } from "drizzle-orm";

import { ensureInbox } from "#modules/destination/inbox";
import {
  canUseDomain,
  checkSharedIdentityQuota,
  checkSharedName,
  checkSharedNameQuota,
  defaultMessageRetentionHours,
  isLimitedSharedUse,
  noSharedDomains,
  resolveSharedRetentionHours,
  type SharedDomainPolicy,
  generateLocalPart,
  hasExpired,
  MAX_ADDRESS_ALLOCATION_ATTEMPTS,
  MAX_LABEL_LENGTH,
  normalizeAddress,
  normalizeChosenName,
  normalizeExpiration,
  normalizeLabel,
  messageRetentionMs,
  normalizeMessageRetentionHours,
  normalizeRequiredId,
  NymveilError,
  resolveIdentityExpiration,
  type Caller,
  type IdentityRecord,
} from "@nymveil/core";
import {
  apiKey,
  domain,
  identity,
  identityDestination,
  message,
  oauthClient,
  type Database,
} from "@nymveil/db";

import { identitiesVisibleTo } from "./access";
import type { IdentityModel } from "./model";
import { countActiveSharedIdentities, countChosenSharedNames } from "./quota";
import { isAddressRetired } from "./retired";

export interface IdentityServiceOptions {
  now?: () => Date;
  generateId?: () => string;
  generateLocalPart?: () => string;
  sharedDomains?: SharedDomainPolicy;
}

/** `undefined` means "unchanged" and `null` means "clear", so both pass through untouched. */
function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  return value === undefined || value === null ? value : new Date(value);
}

const identityNotFound = () =>
  new NymveilError("not_found", "The requested identity was not found.");

export function createIdentityService(db: Database, options: IdentityServiceOptions = {}) {
  const sharedDomains = options.sharedDomains ?? noSharedDomains;
  const now = options.now ?? (() => new Date());
  const generateId = options.generateId ?? (() => crypto.randomUUID());
  const nextLocalPart = options.generateLocalPart ?? (() => generateLocalPart());

  async function getOwnedIdentity(caller: Caller, identityId: string): Promise<IdentityRecord> {
    const [row] = await db
      .select()
      .from(identity)
      .where(
        and(
          eq(identity.id, normalizeRequiredId(identityId, "identityId")),
          ...identitiesVisibleTo(caller),
        ),
      )
      .limit(1);

    if (!row) throw identityNotFound();
    return row;
  }

  // Reads flip overdue identities to "expired" so callers never wait for the scheduled job.
  async function materializeExpiration(record: IdentityRecord): Promise<IdentityRecord> {
    const current = now();
    if (record.status !== "active" || !hasExpired(record, current)) {
      return record;
    }

    const [updated] = await db
      .update(identity)
      .set({ status: "expired", updatedAt: current })
      .where(
        and(
          eq(identity.id, record.id),
          eq(identity.userId, record.userId),
          eq(identity.status, "active"),
          // It may have been extended since it was read.
          lte(identity.expiresAt, current),
        ),
      )
      .returning();

    return updated ?? record;
  }

  async function updateOwned(
    record: IdentityRecord,
    values: Partial<typeof identity.$inferInsert>,
  ): Promise<IdentityRecord> {
    const [updated] = await db
      .update(identity)
      .set(values)
      .where(
        and(
          eq(identity.id, record.id),
          eq(identity.userId, record.userId),
          // Torching is permanent, even when it happens during this change.
          ne(identity.status, "torched"),
        ),
      )
      .returning();

    if (!updated) throw identityNotFound();
    return updated;
  }

  async function getCreatorName(caller: Caller): Promise<string | null> {
    if (caller.apiKeyId) {
      const [key] = await db
        .select({ name: apiKey.name })
        .from(apiKey)
        .where(eq(apiKey.id, caller.apiKeyId));
      return key?.name ?? null;
    }
    if (caller.clientId) {
      const [client] = await db
        .select({ name: oauthClient.name })
        .from(oauthClient)
        .where(eq(oauthClient.clientId, caller.clientId));
      // Anyone can register an app, under a name of any length.
      return client?.name?.slice(0, MAX_LABEL_LENGTH) || "Unnamed app";
    }
    return null;
  }

  return {
    async create(caller: Caller, input: IdentityModel["createBody"]): Promise<IdentityRecord> {
      const ownerId = normalizeRequiredId(caller.userId, "userId");
      const domainId = normalizeRequiredId(input.domainId, "domainId");
      const label = normalizeLabel(input.label);
      const name = input.name === undefined ? undefined : normalizeChosenName(input.name);
      const current = now();
      const expiresAt = resolveIdentityExpiration(
        parseOptionalDate(input.expiresAt),
        caller,
        current,
      );

      const [parentDomain] = await db.select().from(domain).where(eq(domain.id, domainId)).limit(1);

      if (!parentDomain) {
        throw new NymveilError("not_found", "The requested domain was not found.");
      }
      if (!canUseDomain(parentDomain, ownerId, sharedDomains)) {
        throw new NymveilError("invalid_input", "The requested domain cannot be used.");
      }

      let messageRetentionHours = normalizeMessageRetentionHours(
        input.messageRetentionHours ?? defaultMessageRetentionHours(caller),
      );
      // Not atomic: concurrent creates can pass together, which the creation rate limit bounds.
      if (isLimitedSharedUse(parentDomain, ownerId, sharedDomains)) {
        checkSharedIdentityQuota(
          await countActiveSharedIdentities(db, ownerId, sharedDomains, current),
          sharedDomains.limits,
        );
        if (name !== undefined) {
          checkSharedName(name);
          checkSharedNameQuota(
            await countChosenSharedNames(db, ownerId, sharedDomains),
            sharedDomains.limits,
          );
        }
        messageRetentionHours = resolveSharedRetentionHours(
          input.messageRetentionHours,
          defaultMessageRetentionHours(caller),
          sharedDomains.limits,
        );
      }

      const nameTaken = () =>
        new NymveilError("conflict", "That name is taken. Choose another one.");
      if (
        name !== undefined &&
        (await isAddressRetired(db, normalizeAddress(`${name}@${parentDomain.hostname}`)))
      ) {
        throw nameTaken();
      }

      const createdByName = await getCreatorName(caller);

      // Only a random name is worth another try when the address exists.
      const attempts = name === undefined ? MAX_ADDRESS_ALLOCATION_ATTEMPTS : 1;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const address = normalizeAddress(`${name ?? nextLocalPart()}@${parentDomain.hostname}`);
        const localPart = address.slice(0, address.lastIndexOf("@"));

        const [created] = await db
          .insert(identity)
          .values({
            id: generateId(),
            userId: ownerId,
            domainId,
            localPart,
            nameChosen: name !== undefined,
            address,
            label,
            status: "active",
            expiresAt,
            torchedAt: null,
            createdByApiKeyId: caller.apiKeyId,
            createdByClientId: caller.clientId,
            createdByName,
            messageRetentionHours,
            createdAt: current,
            updatedAt: current,
          })
          .onConflictDoNothing()
          .returning();

        if (created) {
          // New identities land in the inbox by default; users can detach it later.
          const inbox = await ensureInbox(db, ownerId, current);
          await db
            .insert(identityDestination)
            .values({ identityId: created.id, destinationId: inbox.id, createdAt: current })
            .onConflictDoNothing();
          return created;
        }
      }

      if (name !== undefined) throw nameTaken();
      throw new NymveilError("conflict", "The identity address could not be allocated.");
    },

    async list(caller: Caller): Promise<IdentityRecord[]> {
      const ownerId = normalizeRequiredId(caller.userId, "userId");
      const current = now();

      // One set-based update instead of a write per overdue row.
      await db
        .update(identity)
        .set({ status: "expired", updatedAt: current })
        .where(
          and(
            eq(identity.userId, ownerId),
            eq(identity.status, "active"),
            lte(identity.expiresAt, current),
          ),
        );

      return db
        .select()
        .from(identity)
        .where(and(...identitiesVisibleTo(caller)))
        .orderBy(desc(identity.createdAt), desc(identity.id));
    },

    async get(caller: Caller, identityId: string): Promise<IdentityRecord> {
      return materializeExpiration(await getOwnedIdentity(caller, identityId));
    },

    async update(
      caller: Caller,
      identityId: string,
      input: IdentityModel["updateBody"],
    ): Promise<IdentityRecord> {
      const record = await materializeExpiration(await getOwnedIdentity(caller, identityId));

      const { label, expiresAt, messageRetentionHours } = input;
      const renewing = record.status === "expired";

      if (record.status === "torched") {
        throw new NymveilError("invalid_state", "A torched identity cannot be changed.");
      }
      if (renewing && expiresAt === undefined) {
        throw new NymveilError(
          "invalid_state",
          "This identity has expired. Set a new expiry to use it again.",
        );
      }
      if (label === undefined && expiresAt === undefined && messageRetentionHours === undefined) {
        throw new NymveilError("invalid_input", "At least one identity field is required.");
      }

      const current = now();
      if (renewing || messageRetentionHours !== undefined) {
        const [parentDomain] = await db
          .select()
          .from(domain)
          .where(eq(domain.id, record.domainId))
          .limit(1);
        if (
          renewing &&
          (!parentDomain || !canUseDomain(parentDomain, record.userId, sharedDomains))
        ) {
          throw new NymveilError("invalid_input", "This identity's domain cannot be used.");
        }
        if (parentDomain && isLimitedSharedUse(parentDomain, record.userId, sharedDomains)) {
          if (renewing) {
            checkSharedIdentityQuota(
              await countActiveSharedIdentities(db, record.userId, sharedDomains, current),
              sharedDomains.limits,
            );
          }
          if (messageRetentionHours !== undefined) {
            resolveSharedRetentionHours(
              messageRetentionHours,
              messageRetentionHours,
              sharedDomains.limits,
            );
          }
        }
      }

      const updated = await updateOwned(record, {
        ...(label !== undefined && { label: normalizeLabel(label) }),
        ...(expiresAt !== undefined && {
          status: "active" as const,
          expiresAt: normalizeExpiration(parseOptionalDate(expiresAt), current),
        }),
        ...(messageRetentionHours !== undefined && {
          messageRetentionHours: normalizeMessageRetentionHours(messageRetentionHours),
        }),
        updatedAt: current,
      });

      // Mail already stored follows the new setting, so shortening it actually removes old mail.
      if (messageRetentionHours !== undefined) {
        await db
          .update(message)
          .set({
            expiresAt: sql`${message.createdAt} + ${messageRetentionMs(messageRetentionHours)}`,
          })
          .where(eq(message.identityId, updated.id));
      }
      return updated;
    },

    async torch(caller: Caller, identityId: string): Promise<IdentityRecord> {
      const record = await getOwnedIdentity(caller, identityId);

      if (record.status === "torched") {
        throw new NymveilError("invalid_state", "A torched identity cannot be changed.");
      }

      const current = now();
      return updateOwned(record, { status: "torched", torchedAt: current, updatedAt: current });
    },
  };
}

export type IdentityService = ReturnType<typeof createIdentityService>;
