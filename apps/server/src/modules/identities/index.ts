/**
 * Identities API module (`/api/identities`).
 *
 * Manages user-owned email aliases on verified domains: creation (rate-limited),
 * listing/reading with lazy expiration, label/expiry updates, and permanent torching.
 * All routes require an authenticated session.
 */
import { createRouter } from "../../lib/router";
import type { RateLimiter } from "../../middleware";
import { serializeIdentity } from "./model";
import {
  createIdentityRoute,
  getIdentityRoute,
  listIdentitiesRoute,
  torchIdentityRoute,
  updateIdentityRoute,
} from "./routes";
import type { IdentityService } from "./service";

export interface IdentityRouteDependencies {
  service: IdentityService;
  identityCreationRateLimiter?: RateLimiter;
}

export function createIdentityRoutes({
  service,
  identityCreationRateLimiter,
}: IdentityRouteDependencies) {
  return createRouter()
    .openapi(createIdentityRoute(identityCreationRateLimiter), async (c) => {
      const created = await service.create(c.var.user.id, c.req.valid("json"));
      return c.json({ identity: serializeIdentity(created) }, 201);
    })
    .openapi(listIdentitiesRoute, async (c) => {
      const identities = await service.list(c.var.user.id);
      return c.json({ identities: identities.map(serializeIdentity) }, 200);
    })
    .openapi(getIdentityRoute, async (c) => {
      const record = await service.get(c.var.user.id, c.req.valid("param").id);
      return c.json({ identity: serializeIdentity(record) }, 200);
    })
    .openapi(updateIdentityRoute, async (c) => {
      const updated = await service.update(
        c.var.user.id,
        c.req.valid("param").id,
        c.req.valid("json"),
      );
      return c.json({ identity: serializeIdentity(updated) }, 200);
    })
    .openapi(torchIdentityRoute, async (c) => {
      const torched = await service.torch(c.var.user.id, c.req.valid("param").id);
      return c.json({ identity: serializeIdentity(torched) }, 200);
    });
}
