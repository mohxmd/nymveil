/**
 * Notifications API module (`/api/notification-attempts`).
 *
 * Exposes read-only, privacy-safe notification status metadata (no email bodies,
 * notification keys, or provider secrets). Requires an authenticated session.
 */
import { createRouter } from "#lib/router";

import { serializeNotificationAttempt } from "./model";
import * as routes from "./routes";
import type { NotificationService } from "./service";

export function createNotificationRouter(service: NotificationService) {
  return createRouter().openapi(routes.listNotificationAttemptsRoute, async (c) => {
    const attempts = await service.listRecentAttempts(c.var.user.id, c.req.valid("query").limit);
    return c.json({ attempts: attempts.map(serializeNotificationAttempt) }, 200);
  });
}
