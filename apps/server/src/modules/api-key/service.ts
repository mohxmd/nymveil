import { and, asc, count, eq } from "drizzle-orm";

import { shouldUpdateLastUsed } from "#lib/last-used";
import type { AuthUser } from "#lib/router";
import { createSecretKey, hashSecretKey, isSecretKey } from "#lib/secret-key";
import {
  normalizeLabel,
  normalizeRequiredId,
  NymveilError,
  type ApiKeyRecord,
  type Caller,
} from "@nymveil/core";
import { apiKey, user, type Database } from "@nymveil/db";

import type { ApiKeyModel } from "./model";

export const API_KEY_PREFIX = "nv_";
const START_LENGTH = API_KEY_PREFIX.length + 6;
const MAX_API_KEYS_PER_USER = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ApiKeyServiceOptions {
  now?: () => Date;
}

export interface AuthenticatedApiKey {
  caller: Caller;
  user: AuthUser;
}

const apiKeyNotFound = () => new NymveilError("not_found", "The requested API key was not found.");

export function createApiKeyService(db: Database, options: ApiKeyServiceOptions = {}) {
  const now = options.now ?? (() => new Date());

  return {
    list(userId: string): Promise<ApiKeyRecord[]> {
      return db
        .select()
        .from(apiKey)
        .where(eq(apiKey.userId, normalizeRequiredId(userId, "userId")))
        .orderBy(asc(apiKey.createdAt), asc(apiKey.id));
    },

    async create(
      userId: string,
      input: ApiKeyModel["createBody"],
    ): Promise<{ apiKey: ApiKeyRecord; key: string }> {
      const ownerId = normalizeRequiredId(userId, "userId");

      const [existing] = await db
        .select({ total: count() })
        .from(apiKey)
        .where(eq(apiKey.userId, ownerId));
      if ((existing?.total ?? 0) >= MAX_API_KEYS_PER_USER) {
        throw new NymveilError("conflict", "The API key limit has been reached.");
      }

      const key = createSecretKey(API_KEY_PREFIX);
      const current = now();
      const [created] = await db
        .insert(apiKey)
        .values({
          id: crypto.randomUUID(),
          userId: ownerId,
          name: normalizeLabel(input.name),
          start: key.slice(0, START_LENGTH),
          keyHash: await hashSecretKey(key),
          scope: input.scope,
          expiresAt: input.expiresInDays
            ? new Date(current.getTime() + input.expiresInDays * DAY_MS)
            : null,
          lastUsedAt: null,
          createdAt: current,
          updatedAt: current,
        })
        .returning();

      if (!created) throw new Error("The API key was not created.");
      return { apiKey: created, key };
    },

    async delete(userId: string, apiKeyId: string): Promise<void> {
      const [deleted] = await db
        .delete(apiKey)
        .where(
          and(
            eq(apiKey.id, normalizeRequiredId(apiKeyId, "apiKeyId")),
            eq(apiKey.userId, normalizeRequiredId(userId, "userId")),
          ),
        )
        .returning({ id: apiKey.id });

      if (!deleted) throw apiKeyNotFound();
    },

    /** Resolves a presented key to its caller, or `null` if it is unknown or expired. */
    async authenticate(key: string): Promise<AuthenticatedApiKey | null> {
      if (!isSecretKey(API_KEY_PREFIX, key)) return null;

      const [row] = await db
        .select({ apiKey, user })
        .from(apiKey)
        .innerJoin(user, eq(user.id, apiKey.userId))
        .where(eq(apiKey.keyHash, await hashSecretKey(key)))
        .limit(1);

      const current = now();
      if (!row || row.user.blockedAt) return null;
      if (row.apiKey.expiresAt && row.apiKey.expiresAt <= current) return null;

      if (shouldUpdateLastUsed(row.apiKey.lastUsedAt, current)) {
        await db.update(apiKey).set({ lastUsedAt: current }).where(eq(apiKey.id, row.apiKey.id));
      }

      return {
        user: row.user,
        caller: {
          userId: row.apiKey.userId,
          apiKeyId: row.apiKey.id,
          clientId: null,
          ownIdentitiesOnly: row.apiKey.scope === "own",
        },
      };
    },
  };
}

export type ApiKeyService = ReturnType<typeof createApiKeyService>;
