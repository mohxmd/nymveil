import { evlog } from "evlog/hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";

import { apiErrorHandler, apiNotFoundHandler } from "./lib/errors";
import { configOpenApi } from "./lib/openapi";
import { createRouter, type AuthInstance } from "./lib/router";
import {
  AUTH_BASE_PATH,
  createApiRateLimitMiddleware,
  createAuthRateLimitMiddleware,
  requireSession,
  type RateLimiter,
} from "./middleware";
import { createDeliveryRoutes } from "./modules/delivery";
import type { DeliveryService } from "./modules/delivery/service";
import { createDestinationRoutes } from "./modules/destination";
import type { DestinationService } from "./modules/destination/service";
import { createDomainRoutes } from "./modules/domain";
import type { DomainService } from "./modules/domain/service";
import { createIdentityRoutes } from "./modules/identity";
import type { IdentityService } from "./modules/identity/service";

export interface AppDependencies {
  auth: AuthInstance;
  corsOrigin: string;
  apiRateLimiter?: RateLimiter;
  authRateLimiter?: RateLimiter;
  identityCreationRateLimiter?: RateLimiter;
  identities: IdentityService;
  domains: DomainService;
  destinations: DestinationService;
  deliveries: DeliveryService;
}

export function createApp({
  auth,
  corsOrigin,
  apiRateLimiter,
  authRateLimiter,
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
  if (authRateLimiter) {
    app.use(`${AUTH_BASE_PATH}/*`, createAuthRateLimitMiddleware(authRateLimiter));
  }

  // Must run before requireSession so public auth endpoints aren't blocked.
  app.all(`${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));
  app.use("/api/*", requireSession(auth));

  // Routes are chained so their types accumulate into AppType for the web RPC client.
  const routes = app
    .get("/api/me", (c) => c.json({ user: c.var.user }, 200))
    .route(
      "/api/identities",
      createIdentityRoutes({ service: identities, identityCreationRateLimiter }),
    )
    .route("/api/domains", createDomainRoutes(domains))
    .route("/api", createDestinationRoutes(destinations))
    .route("/api", createDeliveryRoutes(deliveries));

  configOpenApi(app);

  app.get("/", (c) => c.text("OK"));
  app.notFound(apiNotFoundHandler);
  app.onError(apiErrorHandler);

  return routes;
}

export type AppType = ReturnType<typeof createApp>;
