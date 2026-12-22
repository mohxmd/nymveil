import { OpenAPIHono } from "@hono/zod-openapi";
import type { EvlogVariables } from "evlog/hono";
import type { Context } from "hono";

import type { Auth, AuthSession, AuthUser } from "@nymveil/auth";
import type { Caller } from "@nymveil/core";

import { apiErrorResponse } from "./errors";

export type AuthInstance = Auth;
export type { AuthSession, AuthUser };

export type AppEnv = EvlogVariables & {
  Variables: {
    /** Memoized caller lookup so every middleware shares one database round trip. */
    callerLookup?: Promise<{ user: AuthUser; caller: Caller } | null>;
    /** Set by `requireCaller`; only read these on routes behind it. */
    user: AuthUser;
    caller: Caller;
  };
};

export type AppContext = Context<AppEnv>;
export type AppOpenApi = OpenAPIHono<AppEnv>;

export function createRouter(): AppOpenApi {
  return new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => {
      if (!result.success) {
        const issueMessage = result.error.issues[0]?.message;
        return apiErrorResponse(c, "bad_request", 400, issueMessage || "The request is invalid.");
      }
    },
  });
}
