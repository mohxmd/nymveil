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
import { createDestinationRouter } from "./modules/destination";
import type { DestinationService } from "./modules/destination/service";
import { createDomainRouter } from "./modules/domain";
import type { DomainService } from "./modules/domain/service";
import { createIdentityRouter } from "./modules/identity";
import type { IdentityService } from "./modules/identity/service";
import { createMessageRouter } from "./modules/message";
import type { MessageService } from "./modules/message/service";
import { createNotificationRouter } from "./modules/notification";
import type { NotificationService } from "./modules/notification/service";

export interface AppDependencies {
  auth: AuthInstance;
  corsOrigin: string;
  apiRateLimiter?: RateLimiter;
  authRateLimiter?: RateLimiter;
  identityCreationRateLimiter?: RateLimiter;
  identities: IdentityService;
  domains: DomainService;
  destinations: DestinationService;
  messages: MessageService;
  notifications: NotificationService;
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
  messages,
  notifications,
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
      createIdentityRouter({ service: identities, identityCreationRateLimiter }),
    )
    .route("/api/domains", createDomainRouter(domains))
    .route("/api", createDestinationRouter(destinations))
    .route("/api", createMessageRouter(messages))
    .route("/api", createNotificationRouter(notifications));

  configOpenApi(app);

  app.get("/", (c) => c.text("OK"));
  app.notFound(apiNotFoundHandler);
  app.onError(apiErrorHandler);

  return routes;
}

export type AppType = ReturnType<typeof createApp>;
