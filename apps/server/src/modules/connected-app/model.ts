import { z } from "@hono/zod-openapi";

import { apiKeyScopes } from "@nymveil/core";

import type { ConnectedApp } from "./service";

const timestamp = z.iso.datetime({ offset: true });

const connectedApp = z
  .object({
    id: z.string(),
    name: z
      .string()
      .nullable()
      .openapi({ description: "What the app calls itself. Any app can use any name." }),
    verifiedHost: z
      .string()
      .nullable()
      .openapi({ description: "The domain that vouches for the app, if any." }),
    scope: z.enum(apiKeyScopes),
    lastUsedAt: timestamp.nullable(),
    connectedAt: timestamp.nullable(),
  })
  .openapi("ConnectedApp");

export const ConnectedAppModel = {
  idParam: z.object({
    appId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .openapi({ param: { name: "appId", in: "path" } }),
  }),
  listResponse: z.object({ connectedApps: z.array(connectedApp) }),
  okResponse: z.object({ ok: z.literal(true) }),
} as const;

export function serializeConnectedApp(app: ConnectedApp) {
  return {
    ...app,
    lastUsedAt: app.lastUsedAt?.toISOString() ?? null,
    connectedAt: app.connectedAt?.toISOString() ?? null,
  };
}
