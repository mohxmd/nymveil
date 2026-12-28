import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { verifyJWT } from "better-auth/crypto";
import { captcha } from "better-auth/plugins";
import { eq } from "drizzle-orm";

import type { Database } from "@nymveil/db";
import * as schema from "@nymveil/db/schema/auth";
import * as oauthSchema from "@nymveil/db/schema/oauth";

import { createMcpPlugins, unusedMcpPaths, type McpConfig } from "./mcp";

export const socialProviders = ["github", "discord"] as const;
export type SocialProvider = (typeof socialProviders)[number];

/** How recently someone without a password must have signed in to delete their account. */
const RECENT_SIGN_IN_MS = 10 * 60 * 1000;

/** An email whose link only the owner of the address may see. */
interface AccountEmail {
  userId: string;
  to: string;
  url: string;
}

export interface AccountEmails {
  sendPasswordReset(email: AccountEmail): Promise<void>;
  sendVerification(email: AccountEmail): Promise<void>;
}

/** Carries the setup code of the first account, next to the sign-up form's fields. */
const SETUP_CODE_HEADER = "x-setup-code";

export type SignUpDecision = "user" | "operator" | "closed" | "wrong_code";

/** The web page that shows how verification went, with `?error=` when it failed. */
const VERIFIED_PATH = "/email-verified";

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
  mcp: McpConfig;
  /** Decides who may create an account, and as what. Without it, everyone may. */
  decideSignUp?: (setupCode: string | null) => Promise<SignUpDecision>;
  /** Secret key of a Cloudflare Turnstile widget. Without it, bots can sign up. */
  turnstileSecretKey?: string;
  /** Without it, password reset and email verification are off. */
  emails?: AccountEmails;
  /**
   * Keeps work alive after the response, such as Workers' `waitUntil`. Without it, a password
   * reset answers slower for addresses that have an account, which reveals them.
   */
  runInBackground?: (work: Promise<unknown>) => void;
  /** Removes the user's data that the database can't cascade. Throw to refuse the deletion. */
  beforeDeleteUser?: (userId: string) => Promise<void>;
}

export function createAuth({
  db,
  secret,
  webOrigin,
  social,
  mcp,
  decideSignUp = async () => "user",
  turnstileSecretKey,
  emails,
  runInBackground,
  beforeDeleteUser,
}: AuthConfig) {
  if (!secret) {
    throw new Error("Auth secret is required.");
  }

  async function authorizeSignUp(headers?: Headers | null): Promise<{ isOperator: boolean }> {
    const decision = await decideSignUp(headers?.get(SETUP_CODE_HEADER) ?? null);
    if (decision === "closed") {
      throw new APIError("FORBIDDEN", { code: "SIGN_UP_CLOSED", message: "Sign-up is closed." });
    }
    if (decision === "wrong_code") {
      throw new APIError("FORBIDDEN", {
        code: "WRONG_SETUP_CODE",
        message: "The setup code is wrong.",
      });
    }
    return { isOperator: decision === "operator" };
  }

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite", schema: { ...schema, ...oauthSchema } }),
    secret,
    baseURL: webOrigin,
    plugins: [
      ...createMcpPlugins(mcp),
      ...(turnstileSecretKey
        ? [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: turnstileSecretKey,
              endpoints: ["/sign-up/email"],
            }),
          ]
        : []),
    ],
    disabledPaths: unusedMcpPaths,
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      // After the "#", which browsers never send, so the token can't end up in request logs.
      sendResetPassword:
        emails &&
        (({ user, token }) =>
          emails.sendPasswordReset({
            userId: user.id,
            to: user.email,
            url: `${webOrigin}/reset-password#${token}`,
          })),
    },
    emailVerification: {
      sendOnSignUp: Boolean(emails),
      sendVerificationEmail:
        emails &&
        (({ user, token }) =>
          emails.sendVerification({
            userId: user.id,
            to: user.email,
            url: `${webOrigin}/api/auth/verify-email?token=${token}&callbackURL=${VERIFIED_PATH}`,
          })),
    },
    socialProviders: social,
    logger: {
      log(level, message, ...details) {
        // Workers can't use the database while they start, so this always fails there. Better
        // Auth tries again when the first app connects.
        if (message.startsWith("oauth-provider: could not seed")) return;
        console[level](`[Better Auth] ${message}`, ...details);
      },
    },
    onAPIError: { errorURL: `${webOrigin}/login` },
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      user: {
        create: {
          // Signing in with a provider for the first time creates an account too.
          before: async (user, ctx) => ({
            data: { ...user, ...(await authorizeSignUp(ctx?.headers)) },
          }),
        },
      },
      session: {
        create: {
          // Every way of signing in ends here, after the password or provider was checked, so
          // only the account's owner learns that it is blocked.
          before: async ({ userId }) => {
            const [row] = await db
              .select({ blockedAt: schema.user.blockedAt })
              .from(schema.user)
              .where(eq(schema.user.id, userId));
            if (row?.blockedAt) {
              throw new APIError("FORBIDDEN", {
                code: "ACCOUNT_BLOCKED",
                message: "This account is blocked.",
              });
            }
          },
        },
      },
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
      additionalFields: {
        isOperator: { type: "boolean", required: false, defaultValue: false, input: false },
      },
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
        // Better Auth lets an app back in without asking once it was allowed. Asking every time
        // shows the user each new connection, and lets them change what the app can see.
        if (ctx.path === "/oauth2/authorize") {
          // Allowing an app runs this again within its own request. That is the answer.
          if (!ctx.request?.url || !new URL(ctx.request.url).pathname.endsWith(ctx.path)) return;
          return { context: { query: { ...ctx.query, prompt: "consent" } } };
        }

        // Checked again when the account is created, but by then Better Auth would have told
        // whether the address already has one.
        if (ctx.path === "/sign-up/email") {
          await authorizeSignUp(ctx.headers);
          return;
        }

        // Someone can sign up with an address that isn't theirs. If a click by its owner were
        // enough, it would verify the stranger's account, so the account must be signed in too.
        if (ctx.path === "/verify-email") {
          const claims = await verifyJWT<{ email: string }>(ctx.query?.token ?? "", secret);
          if (!claims) return; // Better Auth reports what is wrong with the link.
          const current = await getSessionFromCtx(ctx);
          if (current?.user.email !== claims.email) {
            throw ctx.redirect(`${webOrigin}${VERIFIED_PATH}?error=SIGN_IN_REQUIRED`);
          }
          return;
        }

        // Better Auth also answers signed-out callers, for whom a failure here, such as the
        // daily limit, would reveal that the address has an account.
        if (ctx.path === "/send-verification-email" && !(await getSessionFromCtx(ctx))) {
          throw new APIError("UNAUTHORIZED");
        }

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
      backgroundTasks: runInBackground && { handler: runInBackground },
      // Sessions don't need the client IP; rate limiting reads cf-connecting-ip itself.
      ipAddress: { disableIpTracking: true },
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;
export type AuthUser = AuthSession["user"];
