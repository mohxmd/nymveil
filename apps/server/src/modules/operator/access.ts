import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppEnv, AuthUser } from "#lib/router";

/**
 * The operator is whoever verified this address. Without that, anyone could sign up with it
 * before the operator does.
 */
export function isOperator(user: AuthUser, operatorEmail: string | null): boolean {
  return operatorEmail !== null && user.emailVerified && user.email.toLowerCase() === operatorEmail;
}

/** Must run after `requireCaller`, which already keeps API keys away. */
export function requireOperator(operatorEmail: string | null) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!isOperator(c.var.user, operatorEmail)) {
      throw new ApiError("not_found", 404, "The requested resource was not found.");
    }
    await next();
  });
}
