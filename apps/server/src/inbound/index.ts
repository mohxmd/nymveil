import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { SharedDomainPolicy } from "@nymveil/core";
import type { Database } from "@nymveil/db";

import { createInboundMessageStore, type MessageBucket } from "./messages";
import { createNotificationAttemptStore, createNotificationOrchestrator } from "./notifications";
import { createDestinationNotifier } from "./notifier";
import { createInboundEmailProcessor } from "./processor";
import { createInboundRouting } from "./routing";
import type { InboundEmailProcessor } from "./types";

export { createCloudflareEmailHandler } from "./cloudflare-adapter";
export { createTestNotifier } from "./notifier";

export interface InboundPipelineDependencies {
  db: Database;
  credentials: DestinationCredentialStore;
  messageBucket: MessageBucket;
  messageEncryptionKey: string | undefined;
  maxInboundPerDay?: number | null;
  maxStorageBytes?: number | null;
  sharedDomains?: SharedDomainPolicy;
}

/** What every way of receiving mail feeds into. */
export function createInboundPipeline({
  db,
  credentials,
  messageBucket,
  messageEncryptionKey,
  maxInboundPerDay,
  maxStorageBytes,
  sharedDomains,
}: InboundPipelineDependencies): InboundEmailProcessor {
  return createInboundEmailProcessor({
    routing: createInboundRouting(db, { maxInboundPerDay, sharedDomains }),
    messages: createInboundMessageStore({
      db,
      bucket: messageBucket,
      encryptionKey: messageEncryptionKey,
      maxStorageBytes,
    }),
    notifications: createNotificationOrchestrator({
      attemptStore: createNotificationAttemptStore(db),
      notify: createDestinationNotifier(credentials),
    }),
  });
}
