import { NymveilError } from "@nymveil/core";
import { destinationConfiguration, type Database } from "@nymveil/db";
import { eq } from "drizzle-orm";

import { decodeBase64, encodeBase64, importAesGcmKey, open, seal } from "../../lib/crypto";

/** One deliberately vague error for every key, cipher, and parse failure, so nothing leaks. */
export function destinationConfigurationUnavailable(): NymveilError {
  return new NymveilError("unavailable", "Destination configuration is temporarily unavailable.");
}

export interface DestinationCredentialStore {
  save(destinationId: string, configuration: unknown): Promise<void>;
  get(destinationId: string): Promise<unknown | null>;
  delete(destinationId: string): Promise<void>;
}

function isConfigurationObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Stores provider credentials (Discord webhooks, Telegram tokens) encrypted at rest in
 * `destination_configuration` with AES-256-GCM. `encryptionKey` is the base64-encoded
 * 32-byte `DESTINATION_ENCRYPTION_KEY`.
 */
export function createDestinationCredentialStore(
  db: Database,
  encryptionKey: string | undefined,
): DestinationCredentialStore {
  let key: Promise<CryptoKey> | undefined;

  // Imported lazily and once: a missing key only breaks credentialed providers, not the whole API.
  function getKey(): Promise<CryptoKey> {
    key ??= (async () => importAesGcmKey(decodeBase64(encryptionKey ?? "")))().catch(() => {
      key = undefined;
      throw destinationConfigurationUnavailable();
    });
    return key;
  }

  return {
    async save(destinationId, configuration) {
      if (!isConfigurationObject(configuration)) {
        throw destinationConfigurationUnavailable();
      }

      const plaintext = new TextEncoder().encode(JSON.stringify(configuration));
      const box = await seal(await getKey(), plaintext);
      const ciphertext = encodeBase64(box.ciphertext);
      const nonce = encodeBase64(box.nonce);
      const now = new Date();

      await db
        .insert(destinationConfiguration)
        .values({ destinationId, ciphertext, nonce, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: destinationConfiguration.destinationId,
          set: { ciphertext, nonce, updatedAt: now },
        });
    },

    async get(destinationId) {
      const [record] = await db
        .select()
        .from(destinationConfiguration)
        .where(eq(destinationConfiguration.destinationId, destinationId))
        .limit(1);

      if (!record) return null;

      try {
        const plaintext = await open(await getKey(), {
          ciphertext: decodeBase64(record.ciphertext),
          nonce: decodeBase64(record.nonce),
        });
        return JSON.parse(new TextDecoder().decode(plaintext)) as unknown;
      } catch {
        throw destinationConfigurationUnavailable();
      }
    },

    async delete(destinationId) {
      await db
        .delete(destinationConfiguration)
        .where(eq(destinationConfiguration.destinationId, destinationId));
    },
  };
}
