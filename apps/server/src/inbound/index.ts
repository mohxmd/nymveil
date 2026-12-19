import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./delivery";
import {
  createDestinationNotificationResolver,
  createNymveilNotificationDispatcher,
} from "./notifications";
import {
  createInboundEmailProcessor,
  createInboundRouter,
  type InboundDeliveryPort,
  type InboundRoutingPort,
} from "./processor";
import type { InboundEmailProcessor } from "./types";

export interface InboundEmailHandlerDependencies {
  readonly routing: InboundRoutingPort;
  readonly delivery: InboundDeliveryPort;
}

export function createInboundEmailHandler({
  routing,
  delivery,
}: InboundEmailHandlerDependencies): CloudflareEmailHandler {
  const processor: InboundEmailProcessor = createInboundEmailProcessor({ routing, delivery });

  return createCloudflareEmailHandler(processor);
}

export function createWorkerEmailHandler(
  db: Database,
  destinationCredentials: DestinationCredentialStore,
): CloudflareEmailHandler {
  return createInboundEmailHandler({
    routing: createInboundRouter(db),
    delivery: createDeliveryOrchestrator({
      attemptStore: createDeliveryAttemptStore(db),
      notificationDispatcher: createNymveilNotificationDispatcher(
        createDestinationNotificationResolver(destinationCredentials),
      ),
    }),
  });
}
