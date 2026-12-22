/**
 * Usage API module (`/api/me/usage`).
 *
 * Reports how much of the shared-domain limits the caller has used. Custom domains
 * have no limits and do not appear here.
 */
import { createRouter } from "#lib/router";

import * as routes from "./routes";
import type { UsageService } from "./service";

export function createUsageRouter(service: UsageService) {
  return createRouter().openapi(routes.getUsageRoute, async (c) =>
    c.json(await service.get(c.var.user.id), 200),
  );
}
