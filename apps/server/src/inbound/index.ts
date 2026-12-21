import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createInboundMessageStore, type MessageBucket } from "./messages";
import { createNotificationAttemptStore, createNotificationOrchestrator } from "./notifications";
import { createDestinationNotifier } from "./notifier";
import { createInboundEmailProcessor } from "./processor";
import { createInboundRouting } from "./routing";

export interface EmailHandlerDependencies {
  db: Database;
  credentials: DestinationCredentialStore;
  messageBucket: MessageBucket;
  messageEncryptionKey: string | undefined;
}

export function createWorkerEmailHandler({
  db,
  credentials,
  messageBucket,
  messageEncryptionKey,
}: EmailHandlerDependencies): CloudflareEmailHandler {
  const processor = createInboundEmailProcessor({
    routing: createInboundRouting(db),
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
