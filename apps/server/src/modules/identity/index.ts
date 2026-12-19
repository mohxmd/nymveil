/**
 * Identities API module (`/api/identities`).
 *
 * Manages user-owned email aliases on verified domains: creation (rate-limited),
 * listing/reading with lazy expiration, label/expiry updates, and permanent torching.
 * All routes require an authenticated session.
 */
import { createRouter } from "#lib/router";
import { createUserRateLimitMiddleware, type RateLimiter } from "#middleware";

import { serializeIdentity } from "./model";
import * as routes from "./routes";
import type { IdentityService } from "./service";

export interface IdentityRouterDependencies {
  service: IdentityService;
  identityCreationRateLimiter?: RateLimiter;
}

export function createIdentityRouter({
  service,
  identityCreationRateLimiter,
}: IdentityRouterDependencies) {
  const createRateLimit = identityCreationRateLimiter
    ? [createUserRateLimitMiddleware(identityCreationRateLimiter, "identity:create")]
    : [];

  return createRouter()
    .openapi({ ...routes.createIdentityRoute, middleware: createRateLimit }, async (c) => {
      const created = await service.create(c.var.user.id, c.req.valid("json"));
      return c.json({ identity: serializeIdentity(created) }, 201);
    })
    .openapi(routes.listIdentitiesRoute, async (c) => {
      const identities = await service.list(c.var.user.id);
      return c.json({ identities: identities.map(serializeIdentity) }, 200);
    })
    .openapi(routes.getIdentityRoute, async (c) => {
      const record = await service.get(c.var.user.id, c.req.valid("param").id);
      return c.json({ identity: serializeIdentity(record) }, 200);
    })
    .openapi(routes.updateIdentityRoute, async (c) => {
      const updated = await service.update(
        c.var.user.id,
        c.req.valid("param").id,
        c.req.valid("json"),
      );
      return c.json({ identity: serializeIdentity(updated) }, 200);
    })
    .openapi(routes.torchIdentityRoute, async (c) => {
      const torched = await service.torch(c.var.user.id, c.req.valid("param").id);
      return c.json({ identity: serializeIdentity(torched) }, 200);
    });
}
