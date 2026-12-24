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
