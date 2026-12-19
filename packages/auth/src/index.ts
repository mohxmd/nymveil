import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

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
}

export function createAuth({ db, secret, baseURL, trustedOrigins }: AuthConfig) {
  if (!secret) {
    throw new Error("Auth secret is required.");
  }

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    secret,
    baseURL,
    trustedOrigins,
    emailAndPassword: { enabled: true },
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
