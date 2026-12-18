/**
 * Deliveries API module (`/api/delivery-attempts`).
 *
 * Exposes read-only, privacy-safe delivery status metadata (no email bodies,
 * delivery keys, or provider secrets). Requires an authenticated session.
 */
import { createRouter } from "../../lib/router";
import { serializeDeliveryAttempt } from "./model";
import { listDeliveryAttemptsRoute } from "./routes";
import type { DeliveryService } from "./service";

export function createDeliveryRoutes(service: DeliveryService) {
  return createRouter().openapi(listDeliveryAttemptsRoute, async (c) => {
    const attempts = await service.listRecentAttempts(c.var.user.id, c.req.valid("query").limit);
    return c.json({ attempts: attempts.map(serializeDeliveryAttempt) }, 200);
  });
}
