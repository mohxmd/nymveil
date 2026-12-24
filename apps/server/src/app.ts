import { evlog } from "evlog/hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";

import type { SocialProvider } from "@nymveil/auth";

import { apiErrorHandler, apiNotFoundHandler } from "./lib/errors";
import { configOpenApi } from "./lib/openapi";
import { createRouter, type AuthInstance } from "./lib/router";
import { createMcpRoute, MCP_PATH } from "./mcp";
import {
  AUTH_BASE_PATH,
  createApiRateLimitMiddleware,
  createAuthRateLimitMiddleware,
  createCallerResolver,
  requireCaller,
  type RateLimiter,
} from "./middleware";
import { createApiKeyRouter } from "./modules/api-key";
import type { ApiKeyService } from "./modules/api-key/service";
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
import { createUsageRouter } from "./modules/usage";
import type { UsageService } from "./modules/usage/service";

export interface AppDependencies {
  auth: AuthInstance;
  signInProviders?: SocialProvider[];
  /** False when no sending address is set, so the web app hides what needs email. */
  emailEnabled?: boolean;
  corsOrigin: string;
  apiRateLimiter?: RateLimiter;
  authRateLimiter?: RateLimiter;
  identityCreationRateLimiter?: RateLimiter;
  destinationTestRateLimiter?: RateLimiter;
  remoteImagesRateLimiter?: RateLimiter;
  apiKeys: ApiKeyService;
  identities: IdentityService;
  domains: DomainService;
  destinations: DestinationService;
  messages: MessageService;
  notifications: NotificationService;
  usage: UsageService;
}

export function createApp({
  auth,
  signInProviders = [],
  emailEnabled = false,
  corsOrigin,
  apiRateLimiter,
  authRateLimiter,
  identityCreationRateLimiter,
  destinationTestRateLimiter,
  remoteImagesRateLimiter,
  apiKeys,
  identities,
  domains,
  destinations,
  messages,
  notifications,
  usage,
}: AppDependencies) {
  const app = createRouter();
  const resolveCaller = createCallerResolver(auth, apiKeys);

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
    const apiRateLimit = createApiRateLimitMiddleware(resolveCaller, apiRateLimiter);
    app.use("/api/*", apiRateLimit);
    app.use(MCP_PATH, apiRateLimit);
  }
  if (authRateLimiter) {
    app.use(`${AUTH_BASE_PATH}/*`, createAuthRateLimitMiddleware(authRateLimiter));
  }

  // Public routes must be registered before requireCaller.
  app.all(`${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));
  const publicRoutes = app.get("/api/sign-in-options", (c) =>
    c.json({ providers: signInProviders, emailEnabled }, 200),
  );
  app.use("/api/*", requireCaller(resolveCaller));
  app.use(MCP_PATH, requireCaller(resolveCaller));
  app.all(MCP_PATH, createMcpRoute({ domains, identities, messages, identityCreationRateLimiter }));

  // Routes are chained so their types accumulate into AppType for the web RPC client.
  const routes = publicRoutes
    .get("/api/me", (c) => c.json({ user: c.var.user }, 200))
    .route(
      "/api/identities",
      createIdentityRouter({ service: identities, identityCreationRateLimiter }),
    )
    .route("/api/domains", createDomainRouter(domains))
    .route("/api", createApiKeyRouter(apiKeys))
    .route("/api", createDestinationRouter({ service: destinations, destinationTestRateLimiter }))
    .route("/api", createMessageRouter({ service: messages, remoteImagesRateLimiter }))
    .route("/api", createNotificationRouter(notifications))
    .route("/api", createUsageRouter(usage));

  configOpenApi(app);

  app.get("/", (c) => c.text("OK"));
  app.notFound(apiNotFoundHandler);
  app.onError(apiErrorHandler);

  return routes;
}

export type AppType = ReturnType<typeof createApp>;
