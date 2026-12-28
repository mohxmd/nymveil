import { evlog } from "evlog/hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";

import type { SocialProvider } from "@nymveil/auth";

import { createForwardedEmailRouter } from "./inbound/http-adapter";
import type { InboundEmailProcessor } from "./inbound/types";
import { apiErrorHandler, apiNotFoundHandler } from "./lib/errors";
import { configOpenApi } from "./lib/openapi";
import { createRouter, type AuthInstance } from "./lib/router";
import { createMcpChallengeMiddleware, createMcpRoute } from "./mcp";
import {
  AUTH_BASE_PATH,
  createApiRateLimitMiddleware,
  createAuthRateLimitMiddleware,
  createCallerResolver,
  MCP_PATH,
  requireCaller,
  type RateLimiter,
} from "./middleware";
import { createApiKeyRouter } from "./modules/api-key";
import type { ApiKeyService } from "./modules/api-key/service";
import { createConnectedAppRouter } from "./modules/connected-app";
import type { ConnectedAppService } from "./modules/connected-app/service";
import { createDestinationRouter } from "./modules/destination";
import type { DestinationService } from "./modules/destination/service";
import { createDomainRouter } from "./modules/domain";
import type { DomainService } from "./modules/domain/service";
import { createIdentityRouter } from "./modules/identity";
import type { IdentityService } from "./modules/identity/service";
import { createMessageRouter } from "./modules/message";
import type { ReplyService } from "./modules/message/reply";
import type { MessageService } from "./modules/message/service";
import { createNotificationRouter } from "./modules/notification";
import type { NotificationService } from "./modules/notification/service";
import { createOperatorRouter, createSetupRouter } from "./modules/operator";
import type { OperatorService } from "./modules/operator/service";
import type { OperatorSetup } from "./modules/operator/setup";
import { createUsageRouter } from "./modules/usage";
import type { UsageService } from "./modules/usage/service";

/** Where MCP clients look up how to sign in. Better Auth answers them. */
const OAUTH_DISCOVERY_PATHS = "/.well-known/*";

export interface AppDependencies {
  auth: AuthInstance;
  signInProviders?: SocialProvider[];
  /** False when no sending address is set, so the web app hides what needs email. */
  emailEnabled?: boolean;
  /** Set when signing up needs a Cloudflare Turnstile token. */
  captchaSiteKey?: string | null;
  siteUrl?: string | null;
  /** Origin of the web app. */
  corsOrigin: string;
  apiRateLimiter?: RateLimiter;
  authRateLimiter?: RateLimiter;
  identityCreationRateLimiter?: RateLimiter;
  destinationTestRateLimiter?: RateLimiter;
  remoteImagesRateLimiter?: RateLimiter;
  inboundEmail: InboundEmailProcessor;
  apiKeys: ApiKeyService;
  connectedApps: ConnectedAppService;
  identities: IdentityService;
  domains: DomainService;
  destinations: DestinationService;
  messages: MessageService;
  replies: ReplyService;
  notifications: NotificationService;
  usage: UsageService;
  operator: OperatorService;
  operatorSetup: OperatorSetup;
}

export function createApp({
  auth,
  signInProviders = [],
  emailEnabled = false,
  captchaSiteKey = null,
  siteUrl = null,
  corsOrigin,
  apiRateLimiter,
  authRateLimiter,
  identityCreationRateLimiter,
  destinationTestRateLimiter,
  remoteImagesRateLimiter,
  inboundEmail,
  apiKeys,
  connectedApps,
  identities,
  domains,
  destinations,
  messages,
  replies,
  notifications,
  usage,
  operator,
  operatorSetup,
}: AppDependencies) {
  const app = createRouter();
  const resolveCaller = createCallerResolver(auth, apiKeys, connectedApps);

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
  app.use(MCP_PATH, createMcpChallengeMiddleware(corsOrigin));

  // Ahead of the API's own authentication and limits: it has a key of its own.
  app.route(
    "/api/inbound",
    createForwardedEmailRouter({
      processor: inboundEmail,
      findDomain: domains.findByForwardingKey,
      rateLimiter: apiRateLimiter,
    }),
  );

  if (apiRateLimiter) {
    const apiRateLimit = createApiRateLimitMiddleware(resolveCaller, apiRateLimiter);
    app.use("/api/*", apiRateLimit);
    app.use(MCP_PATH, apiRateLimit);
    app.use(OAUTH_DISCOVERY_PATHS, apiRateLimit);
  }
  if (authRateLimiter) {
    app.use(`${AUTH_BASE_PATH}/*`, createAuthRateLimitMiddleware(authRateLimiter));
  }

  // Public routes must be registered before requireCaller.
  app.get(`${AUTH_BASE_PATH}/oauth2/authorize`, (c) => {
    // Better Auth answers a fetch with JSON instead of a redirect. People open this in a
    // browser, but Node labels everything that `vite dev` proxies a fetch.
    const headers = new Headers(c.req.raw.headers);
    headers.set("sec-fetch-mode", "navigate");
    return auth.handler(new Request(c.req.raw, { headers }));
  });
  app.all(`${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));
  app.get(OAUTH_DISCOVERY_PATHS, (c) => auth.handler(c.req.raw));
  const publicRoutes = app.get("/api/sign-in-options", async (c) =>
    c.json(
      {
        providers: signInProviders,
        emailEnabled,
        captchaSiteKey,
        siteUrl,
        signUp: await operatorSetup.signUpMode(),
      },
      200,
    ),
  );
  app.use("/api/*", requireCaller(resolveCaller));
  app.use(MCP_PATH, requireCaller(resolveCaller));
  app.all(MCP_PATH, createMcpRoute({ domains, identities, messages, identityCreationRateLimiter }));

  // Routes are chained so their types accumulate into AppType for the web RPC client.
  const routes = publicRoutes
    .get("/api/me", (c) => {
      const { id, name, email, emailVerified, image, createdAt, updatedAt } = c.var.user;
      return c.json(
        {
          user: {
            id,
            name,
            email,
            emailVerified,
            image,
            createdAt,
            updatedAt,
            isOperator: Boolean(c.var.user.isOperator),
          },
        },
        200,
      );
    })
    .route(
      "/api/identities",
      createIdentityRouter({ service: identities, identityCreationRateLimiter }),
    )
    .route("/api/domains", createDomainRouter(domains))
    .route("/api", createApiKeyRouter(apiKeys))
    .route("/api", createConnectedAppRouter(connectedApps))
    .route("/api", createDestinationRouter({ service: destinations, destinationTestRateLimiter }))
    .route("/api", createMessageRouter({ service: messages, replies, remoteImagesRateLimiter }))
    .route("/api", createNotificationRouter(notifications))
    .route("/api", createUsageRouter(usage))
    .route("/api/operator", createOperatorRouter(operator))
    .route("/api/setup", createSetupRouter(operatorSetup));

  configOpenApi(app);

  app.get("/", (c) => c.text("OK"));
  app.notFound(apiNotFoundHandler);
  app.onError(apiErrorHandler);

  return routes;
}

export type AppType = ReturnType<typeof createApp>;
