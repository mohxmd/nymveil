import { createApp, type AppDependencies } from "#app";
import type { AuthInstance, AuthSession } from "#lib/router";
import { mcpAddress } from "#mcp";
import { createAuth, type AuthConfig } from "@nymveil/auth";

export const webOrigin = "http://localhost:5173";

/** Better Auth itself, for tests of what it does with the database. */
export function createTestAuth(
  config: Omit<AuthConfig, "secret" | "webOrigin" | "mcp"> & Partial<Pick<AuthConfig, "mcp">>,
) {
  return createAuth({
    secret: "a-test-secret-with-at-least-32-characters",
    webOrigin,
    mcp: {
      resource: mcpAddress(webOrigin),
      fetchClientMetadata: async () => new Response(null, { status: 404 }),
    },
    ...config,
  });
}

const createdAt = new Date("2026-08-30T12:00:00.000Z");

export const testSession: AuthSession = {
  session: {
    id: "session-1",
    userId: "user-1",
    expiresAt: new Date("2026-09-01T12:00:00.000Z"),
    createdAt,
    updatedAt: createdAt,
    token: "session-token",
  },
  user: {
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    emailVerified: true,
    isOperator: false,
    createdAt,
    updatedAt: createdAt,
  },
};

function createAuthMock(session: AuthSession | null = testSession): AuthInstance {
  return {
    api: { getSession: async () => session },
    handler: async () => new Response(JSON.stringify({ status: "ok" })),
  } as unknown as AuthInstance;
}

type TestAppOptions = Partial<AppDependencies> & { session?: AuthSession | null };

/** The whole app with auth mocked. Modules a test doesn't pass are empty stubs. */
export function createTestApp({ session = testSession, ...dependencies }: TestAppOptions = {}) {
  return createApp({
    apiKeys: { authenticate: async () => null } as unknown as AppDependencies["apiKeys"],
    connectedApps: {
      authenticate: async () => null,
    } as unknown as AppDependencies["connectedApps"],
    inboundEmail: {} as AppDependencies["inboundEmail"],
    identities: {} as AppDependencies["identities"],
    domains: {} as AppDependencies["domains"],
    destinations: {} as AppDependencies["destinations"],
    messages: {} as AppDependencies["messages"],
    replies: { recipientFor: async () => null } as unknown as AppDependencies["replies"],
    notifications: {} as AppDependencies["notifications"],
    usage: {} as AppDependencies["usage"],
    operator: {} as AppDependencies["operator"],
    operatorSetup: {
      signUpMode: async () => "open",
    } as unknown as AppDependencies["operatorSetup"],
    auth: createAuthMock(session),
    corsOrigin: webOrigin,
    ...dependencies,
  });
}
