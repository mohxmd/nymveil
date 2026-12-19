import type { z } from "@hono/zod-openapi";
import { Scalar } from "@scalar/hono-api-reference";

import type { AppOpenApi } from "./router";

export function jsonContent<T extends z.ZodType>(schema: T, description: string) {
  return { description, content: { "application/json": { schema } } };
}

export function jsonBody<T extends z.ZodType>(schema: T) {
  return { content: { "application/json": { schema } }, required: true as const };
}

export function configOpenApi(app: AppOpenApi) {
  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "Nymveil API",
      version: "0.1.0",
      description: "Isolated custom-domain email identity and routing API.",
    },
  });

  app.get(
    "/docs",
    Scalar({
      url: "/openapi.json",
      defaultHttpClient: { targetKey: "js", clientKey: "fetch" },
    }),
  );
}
