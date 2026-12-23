/**
 * Destinations API module (`/api/destinations` & `/api/identities/{identityId}/destinations`).
 *
 * Manages where identity mail goes: the system-managed inbox plus Discord, Telegram, and
 * signed webhook targets with encrypted secrets, and per-identity routing attachments. All routes require an authenticated session.
 */
import { createRouter } from "#lib/router";
import { createUserRateLimitMiddleware, type RateLimiter } from "#middleware";

import { serializeDestination } from "./model";
import * as routes from "./routes";
import type { DestinationService } from "./service";

export interface DestinationRouterDependencies {
  service: DestinationService;
  destinationTestRateLimiter?: RateLimiter;
}

export function createDestinationRouter({
  service,
  destinationTestRateLimiter,
}: DestinationRouterDependencies) {
  const testRateLimit = destinationTestRateLimiter
    ? [createUserRateLimitMiddleware(destinationTestRateLimiter, "destination:test")]
    : [];

  return createRouter()
    .openapi(routes.listDestinationsRoute, async (c) => {
      const items = await service.list(c.var.user.id);
      return c.json({ destinations: items.map(serializeDestination) }, 200);
    })
    .openapi(routes.createDestinationRoute, async (c) => {
      const { destination, signingSecret } = await service.create(
        c.var.user.id,
        c.req.valid("json"),
      );
      if (signingSecret) c.header("Cache-Control", "no-store");
      return c.json(
        {
          destination: serializeDestination(destination),
          ...(signingSecret && { signingSecret }),
        },
        201,
      );
    })
    .openapi(routes.rotateSigningSecretRoute, async (c) => {
      const signingSecret = await service.rotateSigningSecret(
        c.var.user.id,
        c.req.valid("param").destinationId,
      );
      c.header("Cache-Control", "no-store");
      return c.json({ signingSecret }, 200);
    })
    .openapi({ ...routes.testDestinationRoute, middleware: testRateLimit }, async (c) => {
      const errorCode = await service.sendTest(c.var.user.id, c.req.valid("param").destinationId);
      return c.json({ errorCode }, 200);
    })
    .openapi(routes.updateDestinationRoute, async (c) => {
      const updated = await service.update(
        c.var.user.id,
        c.req.valid("param").destinationId,
        c.req.valid("json"),
      );
      return c.json({ destination: serializeDestination(updated) }, 200);
    })
    .openapi(routes.deleteDestinationRoute, async (c) => {
      await service.delete(c.var.user.id, c.req.valid("param").destinationId);
      return c.json({ ok: true as const }, 200);
    })
    .openapi(routes.listIdentityDestinationsRoute, async (c) => {
      const options = await service.listForIdentity(c.var.user.id, c.req.valid("param").identityId);
      return c.json(
        {
          destinations: options.map(({ destination, selected }) => ({
            ...serializeDestination(destination),
            selected,
          })),
        },
        200,
      );
    })
    .openapi(routes.attachDestinationRoute, async (c) => {
      const { identityId, destinationId } = c.req.valid("param");
      await service.attachToIdentity(c.var.user.id, identityId, destinationId);
      return c.json({ ok: true as const }, 200);
    })
    .openapi(routes.detachDestinationRoute, async (c) => {
      const { identityId, destinationId } = c.req.valid("param");
      await service.detachFromIdentity(c.var.user.id, identityId, destinationId);
      return c.json({ ok: true as const }, 200);
    });
}
