import { createRouter } from "#lib/router";

import { serializeConnectedApp } from "./model";
import * as routes from "./routes";
import type { ConnectedAppService } from "./service";

export function createConnectedAppRouter(service: ConnectedAppService) {
  return createRouter()
    .openapi(routes.listConnectedAppsRoute, async (c) => {
      const apps = await service.list(c.var.user.id);
      return c.json({ connectedApps: apps.map(serializeConnectedApp) }, 200);
    })
    .openapi(routes.disconnectAppRoute, async (c) => {
      await service.disconnect(c.var.user.id, c.req.valid("param").appId);
      return c.json({ ok: true as const }, 200);
    });
}
