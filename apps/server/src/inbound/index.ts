import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./delivery";
import {
  createDestinationNotificationResolver,
  createNymveilNotificationDispatcher,
} from "./notifications";
import { createInboundEmailProcessor, createInboundRouter } from "./processor";

export function createWorkerEmailHandler(
  db: Database,
  destinationCredentials: DestinationCredentialStore,
): CloudflareEmailHandler {
  const processor = createInboundEmailProcessor({
    routing: createInboundRouter(db),
    delivery: createDeliveryOrchestrator({
      attemptStore: createDeliveryAttemptStore(db),
      notificationDispatcher: createNymveilNotificationDispatcher(
        createDestinationNotificationResolver(destinationCredentials),
      ),
    }),
  });

  return createCloudflareEmailHandler(processor);
}
