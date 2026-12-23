import { and, asc, eq } from "drizzle-orm";

import {
  isRoutable,
  normalizeDestinationTargetRef,
  normalizeLabel,
  normalizeRequiredId,
  NymveilError,
  type DestinationRecord,
  type IdentityDestinationRecord,
  type IdentityRecord,
  type NotificationFailureCode,
} from "@nymveil/core";
import { destination, identity, identityDestination, type Database } from "@nymveil/db";
import { generateWebhookSecret } from "@nymveil/notifications";

import {
  destinationConfigurationUnavailable,
  type DestinationCredentialStore,
} from "./credentials";
import { ensureInbox } from "./inbox";
import type { DestinationModel } from "./model";
import { webhookDestinationConfiguration } from "./provider-config";

/** Sends a sample notification. Resolves `null` on success, otherwise why it failed. */
export type DestinationTester = (
  destination: DestinationRecord,
) => Promise<NotificationFailureCode | null>;

export interface DestinationServiceOptions {
  credentials?: DestinationCredentialStore;
  sendTest?: DestinationTester;
  now?: () => Date;
}

export interface IdentityDestinationOption {
  destination: DestinationRecord;
  selected: boolean;
}

const destinationNotFound = () =>
  new NymveilError("not_found", "The requested destination was not found.");

export function createDestinationService(db: Database, options: DestinationServiceOptions = {}) {
  const now = options.now ?? (() => new Date());

  async function getOwnedDestination(
    userId: string,
    destinationId: string,
  ): Promise<DestinationRecord> {
    const [row] = await db
      .select()
      .from(destination)
      .where(
        and(
          eq(destination.id, normalizeRequiredId(destinationId, "destinationId")),
          eq(destination.userId, normalizeRequiredId(userId, "userId")),
        ),
      )
      .limit(1);

    if (!row) throw destinationNotFound();
    return row;
  }

  async function getOwnedIdentity(userId: string, identityId: string): Promise<IdentityRecord> {
    const [row] = await db
      .select()
      .from(identity)
      .where(
        and(
          eq(identity.id, normalizeRequiredId(identityId, "identityId")),
          eq(identity.userId, normalizeRequiredId(userId, "userId")),
        ),
      )
      .limit(1);

    if (!row) {
      throw new NymveilError("not_found", "The requested identity was not found.");
    }
    return row;
  }

  async function getActiveIdentity(userId: string, identityId: string): Promise<IdentityRecord> {
    const record = await getOwnedIdentity(userId, identityId);

    if (!isRoutable(record, now())) {
      throw new NymveilError(
        "invalid_state",
        "Only an active identity can change its destinations.",
      );
    }

    return record;
  }

  return {
    async list(userId: string): Promise<DestinationRecord[]> {
      const ownerId = normalizeRequiredId(userId, "userId");
      await ensureInbox(db, ownerId, now());
      return db
        .select()
        .from(destination)
        .where(eq(destination.userId, ownerId))
        .orderBy(asc(destination.createdAt), asc(destination.id));
    },

    /** `signingSecret` is set only for webhooks, and is never readable again. */
    async create(
      userId: string,
      input: DestinationModel["createBody"],
    ): Promise<{ destination: DestinationRecord; signingSecret: string | null }> {
      const ownerId = normalizeRequiredId(userId, "userId");

      const { credentials } = options;
      if (!credentials) throw destinationConfigurationUnavailable();

      const signingSecret = input.provider === "webhook" ? generateWebhookSecret() : null;
      // A webhook's target is its host: shown nowhere, but marks it available like the others.
      const targetRef =
        input.provider === "webhook" ? new URL(input.config.url).host : input.targetRef;
      const config =
        input.provider === "webhook" ? { ...input.config, signingSecret } : input.config;

      const current = now();
      const [created] = await db
        .insert(destination)
        .values({
          id: crypto.randomUUID(),
          userId: ownerId,
          provider: input.provider,
          label: normalizeLabel(input.label),
          targetRef: normalizeDestinationTargetRef(input.provider, targetRef),
          enabled: true,
          includeVerificationCode: input.includeVerificationCode ?? false,
          createdAt: current,
          updatedAt: current,
        })
        .returning();

      if (!created) {
        throw new Error("The destination was not created.");
      }

      // Compensate instead of leaving a destination row without its encrypted credentials.
      try {
        await credentials.save(created.id, config);
      } catch (error) {
        await db
          .delete(destination)
          .where(and(eq(destination.id, created.id), eq(destination.userId, ownerId)));
        throw error;
      }

      return { destination: created, signingSecret };
    },

    /** Replaces a webhook's secret at once; the old one stops verifying immediately. */
    async rotateSigningSecret(userId: string, destinationId: string): Promise<string> {
      const record = await getOwnedDestination(userId, destinationId);
      if (record.provider !== "webhook") {
        throw new NymveilError("invalid_input", "Only webhook destinations have a signing secret.");
      }

      const { credentials } = options;
      if (!credentials) throw destinationConfigurationUnavailable();

      const current = webhookDestinationConfiguration.safeParse(await credentials.get(record.id));
      if (!current.success) throw destinationConfigurationUnavailable();

      const signingSecret = generateWebhookSecret();
      await credentials.save(record.id, { ...current.data, signingSecret });
      return signingSecret;
    },

    /** Works while the destination is off, so it can be checked before turning it on. */
    async sendTest(userId: string, destinationId: string): Promise<NotificationFailureCode | null> {
      const record = await getOwnedDestination(userId, destinationId);
      if (record.provider === "inbox") {
        throw new NymveilError("invalid_input", "The inbox doesn't send notifications.");
      }
      if (!options.sendTest) throw destinationConfigurationUnavailable();

      return options.sendTest(record);
    },

    async update(
      userId: string,
      destinationId: string,
      input: DestinationModel["updateBody"],
    ): Promise<DestinationRecord> {
      const record = await getOwnedDestination(userId, destinationId);
      if (record.provider === "webhook" && input.targetRef !== undefined) {
        throw new NymveilError("invalid_input", "A webhook's target comes from its URL.");
      }

      const [updated] = await db
        .update(destination)
        .set({
          ...(input.enabled === undefined ? {} : { enabled: input.enabled }),
          ...(input.label === undefined ? {} : { label: normalizeLabel(input.label) }),
          ...(input.targetRef === undefined
            ? {}
            : { targetRef: normalizeDestinationTargetRef(record.provider, input.targetRef) }),
          ...(input.includeVerificationCode === undefined
            ? {}
            : { includeVerificationCode: input.includeVerificationCode }),
          updatedAt: now(),
        })
        .where(and(eq(destination.id, record.id), eq(destination.userId, record.userId)))
        .returning();

      if (!updated) throw destinationNotFound();
      return updated;
    },

    async delete(userId: string, destinationId: string): Promise<void> {
      const record = await getOwnedDestination(userId, destinationId);

      if (record.provider === "inbox") {
        throw new NymveilError("invalid_state", "The inbox cannot be deleted. Disable it instead.");
      }

      await db
        .delete(destination)
        .where(and(eq(destination.id, record.id), eq(destination.userId, record.userId)));
      // Explicit even though the FK cascades: never rely on PRAGMA foreign_keys to purge secrets.
      await options.credentials?.delete(record.id);
    },

    async listForIdentity(
      userId: string,
      identityId: string,
    ): Promise<IdentityDestinationOption[]> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const targetIdentity = await getOwnedIdentity(ownerId, identityId);
      await ensureInbox(db, ownerId, now());

      const [destinations, routes] = await Promise.all([
        db
          .select()
          .from(destination)
          .where(eq(destination.userId, ownerId))
          .orderBy(asc(destination.createdAt), asc(destination.id)),
        db
          .select()
          .from(identityDestination)
          .where(eq(identityDestination.identityId, targetIdentity.id))
          .orderBy(asc(identityDestination.createdAt), asc(identityDestination.destinationId)),
      ]);

      const selectedIds = new Set(routes.map((route) => route.destinationId));
      return destinations.map((item) => ({
        destination: item,
        selected: selectedIds.has(item.id),
      }));
    },

    async attachToIdentity(
      userId: string,
      identityId: string,
      destinationId: string,
    ): Promise<IdentityDestinationRecord> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const targetIdentity = await getActiveIdentity(ownerId, identityId);
      const targetDestination = await getOwnedDestination(ownerId, destinationId);

      const link = { identityId: targetIdentity.id, destinationId: targetDestination.id };

      // Idempotent: attaching an already attached destination is a no-op.
      await db
        .insert(identityDestination)
        .values({ ...link, createdAt: now() })
        .onConflictDoNothing();

      const [route] = await db
        .select()
        .from(identityDestination)
        .where(
          and(
            eq(identityDestination.identityId, link.identityId),
            eq(identityDestination.destinationId, link.destinationId),
          ),
        )
        .limit(1);

      if (!route) throw destinationNotFound();
      return route;
    },

    async detachFromIdentity(
      userId: string,
      identityId: string,
      destinationId: string,
    ): Promise<void> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const targetIdentity = await getActiveIdentity(ownerId, identityId);
      const targetDestination = await getOwnedDestination(ownerId, destinationId);

      await db
        .delete(identityDestination)
        .where(
          and(
            eq(identityDestination.identityId, targetIdentity.id),
            eq(identityDestination.destinationId, targetDestination.id),
          ),
        );
    },
  };
}

export type DestinationService = ReturnType<typeof createDestinationService>;
