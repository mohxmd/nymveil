import type { AuthConfig } from "@nymveil/auth";

interface SocialEnv {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  DISCORD_CLIENT_ID: string;
  DISCORD_CLIENT_SECRET: string;
}

/** The providers whose OAuth app is configured. The others are not offered. */
export function parseSocialProviders(env: SocialEnv): NonNullable<AuthConfig["social"]> {
  const app = (clientId: string, clientSecret: string) =>
    clientId && clientSecret ? { clientId, clientSecret } : undefined;

  return {
    github: app(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET),
    discord: app(env.DISCORD_CLIENT_ID, env.DISCORD_CLIENT_SECRET),
  };
}
