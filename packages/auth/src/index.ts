import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";

import type { Database } from "@nymveil/db";
import * as schema from "@nymveil/db/schema/auth";

export interface AuthConfig {
  db: Database;
  /** At least 32 random characters; signs session cookies. */
  secret: string;
  /** Public origin of the API server, e.g. `https://api.example.com`. */
  baseURL: string;
  /** Browser origins allowed to call auth endpoints (the web app). */
  trustedOrigins: string[];
  /** Removes the user's data that the database can't cascade. Throw to refuse the deletion. */
  beforeDeleteUser?: (userId: string) => Promise<void>;
}

export function createAuth({ db, secret, baseURL, trustedOrigins, beforeDeleteUser }: AuthConfig) {
  if (!secret) {
    throw new Error("Auth secret is required.");
  }

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    secret,
    baseURL,
    trustedOrigins,
    emailAndPassword: { enabled: true },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async ({ id }) => beforeDeleteUser?.(id),
      },
    },
    // Freshness only guards listing sessions and deleting the account. The device list
    // must work on old sessions, and deletion always asks for the password below.
    session: { freshAge: 0 },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/delete-user" && !ctx.body?.password) {
          throw new APIError("BAD_REQUEST", {
            code: "PASSWORD_REQUIRED",
            message: "Your password is required.",
          });
        }
      }),
    },
    // Its counters live in isolate memory, which Workers don't share. The server
    // enforces limits with Cloudflare rate-limit bindings instead.
    rateLimit: { enabled: false },
    advanced: {
      // Sessions don't need the client IP; rate limiting reads cf-connecting-ip itself.
      ipAddress: { disableIpTracking: true },
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;
export type AuthUser = AuthSession["user"];
