/**
 * API keys module (`/api/api-keys`).
 *
 * Creates, lists, and revokes keys for agents and scripts. Session only: a request
 * made with an API key can never manage keys.
 */
import { createRouter } from "#lib/router";

import { serializeApiKey } from "./model";
import * as routes from "./routes";
import type { ApiKeyService } from "./service";

export function createApiKeyRouter(service: ApiKeyService) {
  return createRouter()
    .openapi(routes.listApiKeysRoute, async (c) => {
      const keys = await service.list(c.var.user.id);
      return c.json({ apiKeys: keys.map(serializeApiKey) }, 200);
    })
    .openapi(routes.createApiKeyRoute, async (c) => {
      const { apiKey, key } = await service.create(c.var.user.id, c.req.valid("json"));
      c.header("Cache-Control", "no-store");
      return c.json({ apiKey: serializeApiKey(apiKey), key }, 201);
    })
    .openapi(routes.deleteApiKeyRoute, async (c) => {
      await service.delete(c.var.user.id, c.req.valid("param").apiKeyId);
      return c.json({ ok: true as const }, 200);
    });
}
