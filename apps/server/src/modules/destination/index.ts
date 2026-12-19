/**
 * Destinations API module (`/api/destinations` & `/api/identities/{identityId}/destinations`).
 *
 * Manages user delivery targets (Dashboard, Discord, Telegram) with encrypted secrets,
 * plus per-identity routing attachments. All routes require an authenticated session.
 */
import { createRouter } from "../../lib/router";
import { serializeDestination } from "./model";
import {
  attachDestinationRoute,
  createDestinationRoute,
  deleteDestinationRoute,
  detachDestinationRoute,
  listDestinationsRoute,
  listIdentityDestinationsRoute,
  updateDestinationRoute,
} from "./routes";
import type { DestinationService } from "./service";

export function createDestinationRoutes(service: DestinationService) {
  return createRouter()
    .openapi(listDestinationsRoute, async (c) => {
      const items = await service.list(c.var.user.id);
      return c.json({ destinations: items.map(serializeDestination) }, 200);
    })
    .openapi(createDestinationRoute, async (c) => {
      const created = await service.create(c.var.user.id, c.req.valid("json"));
      return c.json({ destination: serializeDestination(created) }, 201);
    })
    .openapi(updateDestinationRoute, async (c) => {
      const updated = await service.update(
        c.var.user.id,
        c.req.valid("param").destinationId,
        c.req.valid("json"),
      );
      return c.json({ destination: serializeDestination(updated) }, 200);
    })
    .openapi(deleteDestinationRoute, async (c) => {
      await service.delete(c.var.user.id, c.req.valid("param").destinationId);
      return c.json({ ok: true as const }, 200);
    })
    .openapi(listIdentityDestinationsRoute, async (c) => {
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
    .openapi(attachDestinationRoute, async (c) => {
      const { identityId, destinationId } = c.req.valid("param");
      await service.attachToIdentity(c.var.user.id, identityId, destinationId);
      return c.json({ ok: true as const }, 200);
    })
    .openapi(detachDestinationRoute, async (c) => {
      const { identityId, destinationId } = c.req.valid("param");
      await service.detachFromIdentity(c.var.user.id, identityId, destinationId);
      return c.json({ ok: true as const }, 200);
    });
}
