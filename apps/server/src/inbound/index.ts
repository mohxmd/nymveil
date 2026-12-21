import type { DestinationCredentialStore } from "#modules/destination/credentials";
import type { Database } from "@nymveil/db";

import { createCloudflareEmailHandler, type CloudflareEmailHandler } from "./cloudflare-adapter";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./delivery";
import { createDestinationNotifier } from "./notifications";
import { createInboundEmailProcessor } from "./processor";
import { createInboundRouting } from "./routing";

export function createWorkerEmailHandler(
  db: Database,
  destinationCredentials: DestinationCredentialStore,
): CloudflareEmailHandler {
  const processor = createInboundEmailProcessor({
    routing: createInboundRouting(db),
    delivery: createDeliveryOrchestrator({
      attemptStore: createDeliveryAttemptStore(db),
      notify: createDestinationNotifier(destinationCredentials),
    }),
  });

  return createCloudflareEmailHandler(processor);
}
