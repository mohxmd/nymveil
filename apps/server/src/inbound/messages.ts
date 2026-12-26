import { eq } from "drizzle-orm";

import { encodeHex, lazyAesGcmKey, packSealedBox, seal, sha256 } from "#lib/crypto";
import { readStoredBytes } from "#modules/usage/storage";
import { messageExpiresAt, messageRetentionMs, NymveilError } from "@nymveil/core";
import { message, type Database } from "@nymveil/db";

import type { InboundMessagePort } from "./types";

/** The part of an R2 bucket that storing needs; `R2Bucket` satisfies it. */
export interface MessageBucket {
  put(
    key: string,
    value: Uint8Array,
    options: { customMetadata: Record<string, string> },
  ): Promise<unknown>;
}

export interface InboundMessageStoreDependencies {
  db: Database;
  bucket: MessageBucket;
  /** Base64 32-byte `MESSAGE_ENCRYPTION_KEY`. */
  encryptionKey: string | undefined;
  /** For all mail of one account. `null` means unlimited. */
  maxStorageBytes?: number | null;
  generateId?: () => string;
}

/** Recorded on every object so the key can be rotated without guessing which one sealed it. */
const KEY_VERSION = "1";

function messageStorageUnavailable(): NymveilError {
  return new NymveilError("unavailable", "Message storage is temporarily unavailable.");
}

export function messageStorageKey(userId: string, dedupeKey: string): string {
  return `messages/${userId}/${dedupeKey}.eml`;
}

export async function putSealedMessage(
  bucket: MessageBucket,
  key: CryptoKey,
  storageKey: string,
  raw: Uint8Array<ArrayBuffer>,
): Promise<void> {
  const sealed = packSealedBox(await seal(key, raw));
  await bucket.put(storageKey, sealed, { customMetadata: { keyVersion: KEY_VERSION } });
}

/** Stores the raw email encrypted in R2 and its metadata in D1, once per event and identity. */
export function createInboundMessageStore({
  db,
  bucket,
  encryptionKey,
  maxStorageBytes = null,
  generateId = () => crypto.randomUUID(),
}: InboundMessageStoreDependencies): InboundMessagePort {
  const getKey = lazyAesGcmKey(encryptionKey, messageStorageUnavailable);

  return {
    async save({ eventId, userId, identityId, messageRetentionHours, receivedAt, email }) {
      const dedupeKey = encodeHex(await sha256(`${eventId}\n${identityId}`));

      const [existing] = await db
        .select({ id: message.id })
        .from(message)
        .where(eq(message.dedupeKey, dedupeKey))
        .limit(1);
      if (existing) return "duplicate";

      // Not atomic: mail that arrives at the same moment can go over by a message or two.
      if (
        maxStorageBytes !== null &&
        (await readStoredBytes(db, userId)) + email.raw.byteLength > maxStorageBytes
      ) {
        return "full";
      }

      // The object goes first so a row never points at nothing; a retry rewrites the same key.
      const storageKey = messageStorageKey(userId, dedupeKey);
      await putSealedMessage(bucket, await getKey(), storageKey, email.raw);

      const [created] = await db
        .insert(message)
        .values({
          id: generateId(),
          userId,
          identityId,
          direction: "inbound",
          dedupeKey,
          rfcMessageId: email.messageId,
          inReplyTo: email.inReplyTo,
          fromAddress: email.from,
          toAddresses: [...email.to],
          subject: email.subject,
          preview: email.preview,
          sizeBytes: email.raw.byteLength,
          attachmentCount: email.attachmentCount,
          storageKey,
          readAt: null,
          expiresAt: messageExpiresAt(receivedAt, messageRetentionMs(messageRetentionHours)),
          createdAt: receivedAt,
          updatedAt: receivedAt,
        })
        .onConflictDoNothing()
        .returning({ id: message.id });

      return created ? "stored" : "duplicate";
    },
  };
}
