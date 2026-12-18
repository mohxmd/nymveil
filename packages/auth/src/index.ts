import type { Database } from "@nymveil/db";
import * as schema from "@nymveil/db/schema/auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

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
    advanced: {
      // If the web app and API live on different subdomains, enable
      // `crossSubDomainCookies` here and consider `session.cookieCache`.
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;
export type AuthUser = AuthSession["user"];
