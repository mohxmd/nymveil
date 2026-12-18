import type { ExportedHandler } from "@cloudflare/workers-types";
import { createAuth } from "@nymveil/auth";
import { createDb } from "@nymveil/db";
import { env } from "@nymveil/env/server";
import { initLogger } from "evlog";

import { createApp } from "./app";
import { createInboundEmailHandler } from "./inbound";
import { createDeliveryAttemptStore, createDeliveryOrchestrator } from "./inbound/delivery";
import { createInboundRouter } from "./inbound/processor";
import { createScheduledCleanupHandler, runExpirationCleanup } from "./jobs/cleanup";
import {
  createDestinationNotificationResolver,
  createNymveilNotificationDispatcher,
} from "./inbound/notifications";
import { createCloudflareDomainVerifier } from "./lib/dns";
import { createDeliveryService } from "./modules/deliveries/service";
import { createDestinationCredentialStore } from "./modules/destinations/credentials";
import { createDestinationService } from "./modules/destinations/service";
import { createDomainService } from "./modules/domains/service";
import { createIdentityService } from "./modules/identities/service";

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

initLogger({ env: { service: "nymveil-server" } });

if (!env.API_RATE_LIMITER || !env.IDENTITY_CREATION_RATE_LIMITER) {
  throw new Error("Production rate-limit bindings are required.");
}

const corsOrigin = requireEnv("CORS_ORIGIN", env.CORS_ORIGIN);
const db = createDb({
  url: requireEnv("DATABASE_URL", env.DATABASE_URL),
  authToken: env.DATABASE_AUTH_TOKEN,
});
const auth = createAuth({
  db,
  secret: requireEnv("BETTER_AUTH_SECRET", env.BETTER_AUTH_SECRET),
  baseURL: requireEnv("BETTER_AUTH_URL", env.BETTER_AUTH_URL),
  trustedOrigins: [corsOrigin],
});
const destinationCredentials = createDestinationCredentialStore(db, env.DESTINATION_ENCRYPTION_KEY);

const app = createApp({
  auth,
  corsOrigin,
  apiRateLimiter: env.API_RATE_LIMITER,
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
