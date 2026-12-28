import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppEnv } from "#lib/router";

/** Must run after `requireCaller`, which already keeps API keys away. */
export const requireOperator = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.var.user.isOperator) {
    throw new ApiError("not_found", 404, "The requested resource was not found.");
  }
  await next();
});
