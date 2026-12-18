import { evlog } from "evlog/hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";

import { apiErrorHandler, apiNotFoundHandler } from "./lib/errors";
import { configOpenApi } from "./lib/openapi";
import { createRouter, type AuthInstance } from "./lib/router";
import {
  AUTH_BASE_PATH,
  createApiRateLimitMiddleware,
  requireSession,
  type RateLimiter,
} from "./middleware";
import { createDeliveryRoutes } from "./modules/deliveries";
import type { DeliveryService } from "./modules/deliveries/service";
import { createDestinationRoutes } from "./modules/destinations";
import type { DestinationService } from "./modules/destinations/service";
import { createDomainRoutes } from "./modules/domains";
import type { DomainService } from "./modules/domains/service";
import { createIdentityRoutes } from "./modules/identities";
import type { IdentityService } from "./modules/identities/service";

export interface AppDependencies {
  auth: AuthInstance;
  corsOrigin: string;
  apiRateLimiter?: RateLimiter;
  identityCreationRateLimiter?: RateLimiter;
  /** Feature modules are optional so tests can mount only what they exercise. */
  identities?: IdentityService;
  domains?: DomainService;
  destinations?: DestinationService;
  deliveries?: DeliveryService;
}

export function createApp({
  auth,
  corsOrigin,
  apiRateLimiter,
  identityCreationRateLimiter,
  identities,
  domains,
  destinations,
  deliveries,
}: AppDependencies) {
  const app = createRouter();

  app.use(evlog());
  app.use(
    cors({
      origin: corsOrigin,
      allowMethods: ["DELETE", "GET", "PATCH", "POST", "PUT", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    }),
  );
  app.use(secureHeaders());

  if (apiRateLimiter) {
    app.use("/api/*", createApiRateLimitMiddleware(auth, apiRateLimiter));
  }

  // Better Auth answers its own routes, so they end here and never reach the session gate below.
  app.all(`${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));
  app.use("/api/*", requireSession(auth));

  app.get("/api/me", (c) => c.json({ user: c.var.user }));

  if (identities) {
    app.route(
      "/api/identities",
      createIdentityRoutes({ service: identities, identityCreationRateLimiter }),
    );
  }
  if (domains) {
    app.route("/api/domains", createDomainRoutes(domains));
  }
  if (destinations) {
    app.route("/api", createDestinationRoutes(destinations));
  }
  if (deliveries) {
    app.route("/api", createDeliveryRoutes(deliveries));
  }

  configOpenApi(app);
  app.get("/", (c) => c.text("OK"));
  app.notFound(apiNotFoundHandler);
  app.onError(apiErrorHandler);

  return app;
}

export type AppType = ReturnType<typeof createApp>;
