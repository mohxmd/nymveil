import type { ExportedHandler } from "@cloudflare/workers-types";
import { env } from "cloudflare:workers";
import { initLogger } from "evlog";

import { createAuth } from "@nymveil/auth";
import { createDb } from "@nymveil/db";

import { createApp } from "./app";
import { createInboundEmailHandler } from "./inbound";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./inbound/delivery";
import {
  createDestinationNotificationResolver,
  createNymveilNotificationDispatcher,
} from "./inbound/notifications";
import { createInboundRouter } from "./inbound/processor";
import { createScheduledCleanupHandler, runExpirationCleanup } from "./jobs/cleanup";
import { createCloudflareDomainVerifier } from "./lib/dns";
import { createDeliveryService } from "./modules/delivery/service";
import { createDestinationCredentialStore } from "./modules/destination/credentials";
import { createDestinationService } from "./modules/destination/service";
import { createDomainService } from "./modules/domain/service";
import { createIdentityService } from "./modules/identity/service";

// Values and bindings are validated before deploy by varlock and Alchemy (packages/infra).
initLogger({ env: { service: "nymveil-server" } });

const db = createDb({ url: env.DATABASE_URL, authToken: env.DATABASE_AUTH_TOKEN });
const auth = createAuth({
  db,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.CORS_ORIGIN],
});
const destinationCredentials = createDestinationCredentialStore(db, env.DESTINATION_ENCRYPTION_KEY);

const app = createApp({
  auth,
  corsOrigin: env.CORS_ORIGIN,
  apiRateLimiter: env.API_RATE_LIMITER,
  authRateLimiter: env.AUTH_RATE_LIMITER,
  identityCreationRateLimiter: env.IDENTITY_CREATION_RATE_LIMITER,
  identities: createIdentityService(db),
  domains: createDomainService(db, { verifier: createCloudflareDomainVerifier() }),
  destinations: createDestinationService(db, { credentials: destinationCredentials }),
  deliveries: createDeliveryService(db),
});

const email = createInboundEmailHandler({
  routing: createInboundRouter(db),
  delivery: createDeliveryOrchestrator({
    attemptStore: createDeliveryAttemptStore(db),
    notificationDispatcher: createNymveilNotificationDispatcher(
      createDestinationNotificationResolver(destinationCredentials),
    ),
  }),
});

const scheduled = createScheduledCleanupHandler({ run: () => runExpirationCleanup(db) });

export default {
  fetch: app.fetch,
  scheduled,
  email,
} satisfies Omit<ExportedHandler<Env>, "fetch"> & { fetch: typeof app.fetch };
