import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";

import type { Database } from "@nymveil/db";
import * as schema from "@nymveil/db/schema/auth";

export const socialProviders = ["github", "discord"] as const;
export type SocialProvider = (typeof socialProviders)[number];

/** How recently someone without a password must have signed in to delete their account. */
const RECENT_SIGN_IN_MS = 10 * 60 * 1000;

export interface AuthConfig {
  db: Database;
  /** At least 32 random characters; signs session cookies. */
  secret: string;
  /**
   * Origin of the web app, which proxies `/api/auth`. OAuth providers must send people back
   * there: the cookies that finish the sign-in belong to that site, not to the API's.
   */
  webOrigin: string;
  /** Providers to offer, with the credentials of their OAuth apps. */
  social?: Partial<Record<SocialProvider, { clientId: string; clientSecret: string }>>;
  /** Removes the user's data that the database can't cascade. Throw to refuse the deletion. */
  beforeDeleteUser?: (userId: string) => Promise<void>;
}

export function createAuth({ db, secret, webOrigin, social, beforeDeleteUser }: AuthConfig) {
  if (!secret) {
    throw new Error("Auth secret is required.");
  }

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    secret,
    baseURL: webOrigin,
    emailAndPassword: { enabled: true },
    socialProviders: social,
    onAPIError: { errorURL: `${webOrigin}/login` },
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      account: {
        create: {
          // Providers are only used to sign in, so their tokens are never kept.
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async ({ id }) => beforeDeleteUser?.(id),
      },
    },
    // Freshness only guards listing sessions and deleting the account. The device list
    // must work on old sessions, and deletion has its own check below.
    session: { freshAge: 0 },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Better Auth checks a password when one is sent, but doesn't insist on it.
        if (ctx.path !== "/delete-user" || ctx.body?.password) return;
        const current = await getSessionFromCtx(ctx);
        if (!current) return;

        if (await ctx.context.internalAdapter.findCredentialAccount(current.user.id)) {
          throw new APIError("BAD_REQUEST", {
            code: "PASSWORD_REQUIRED",
            message: "Your password is required.",
          });
        }
        if (Date.now() - current.session.createdAt.getTime() > RECENT_SIGN_IN_MS) {
          throw new APIError("BAD_REQUEST", {
            code: "RECENT_SIGN_IN_REQUIRED",
            message: "Sign in again first.",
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
