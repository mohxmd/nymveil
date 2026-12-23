import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { SharedDomainPolicy } from "@nymveil/core";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createInboundMessageStore, type MessageBucket } from "./messages";
import { createNotificationAttemptStore, createNotificationOrchestrator } from "./notifications";
import { createDestinationNotifier } from "./notifier";
import { createInboundEmailProcessor } from "./processor";
import { createInboundRouting } from "./routing";

export { createTestNotifier } from "./notifier";

export interface EmailHandlerDependencies {
  db: Database;
  credentials: DestinationCredentialStore;
  messageBucket: MessageBucket;
  messageEncryptionKey: string | undefined;
  sharedDomains?: SharedDomainPolicy;
}

export function createWorkerEmailHandler({
  db,
  credentials,
  messageBucket,
  messageEncryptionKey,
  sharedDomains,
}: EmailHandlerDependencies): CloudflareEmailHandler {
  const processor = createInboundEmailProcessor({
    routing: createInboundRouting(db, { sharedDomains }),
    messages: createInboundMessageStore({
      db,
      bucket: messageBucket,
      encryptionKey: messageEncryptionKey,
    }),
    notifications: createNotificationOrchestrator({
      attemptStore: createNotificationAttemptStore(db),
      notify: createDestinationNotifier(credentials),
    }),
  });

  return createCloudflareEmailHandler(processor);
}
