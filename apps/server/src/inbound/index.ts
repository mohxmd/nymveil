import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./delivery";
import { createDestinationNotifier } from "./notifications";
import { createInboundEmailProcessor } from "./processor";
import { createInboundRouting } from "./routing";

export interface EmailHandlerDependencies {
  db: Database;
  credentials: DestinationCredentialStore;
}

export function createWorkerEmailHandler({
  db,
  credentials,
}: EmailHandlerDependencies): CloudflareEmailHandler {
  const processor = createInboundEmailProcessor({
    routing: createInboundRouting(db),
    delivery: createDeliveryOrchestrator({
      attemptStore: createDeliveryAttemptStore(db),
      notify: createDestinationNotifier(credentials),
    }),
  });

  return createCloudflareEmailHandler(processor);
}
