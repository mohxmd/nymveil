// Must stay the first import: Alchemy reads Config values from process.env.
import "varlock/auto-load";

import * as Alchemy from "alchemy";
import * as Cloudflare from "alchemy/Cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";

// Child processes (the web build) would otherwise reuse this resolved env and
// ignore the deployed PUBLIC_SERVER_URL that Alchemy passes them.
delete process.env.__VARLOCK_ENV;

export const server = Cloudflare.Worker("server", {
  main: "../../apps/server/src/index.ts",
  crons: ["0 * * * *"],
  compatibility: {
    flags: ["nodejs_compat"],
  },
  env: {
    DATABASE_URL: Config.redacted("DATABASE_URL"),
    CORS_ORIGIN: Config.string("CORS_ORIGIN"),
    BETTER_AUTH_SECRET: Config.redacted("BETTER_AUTH_SECRET"),
    BETTER_AUTH_URL: Cloudflare.Worker.URL,
    // Empty for the local libSQL server, and Alchemy rejects empty config values.
    ...(process.env.DATABASE_AUTH_TOKEN
      ? { DATABASE_AUTH_TOKEN: Config.redacted("DATABASE_AUTH_TOKEN") }
      : {}),
    DESTINATION_ENCRYPTION_KEY: Config.redacted("DESTINATION_ENCRYPTION_KEY"),
    API_RATE_LIMITER: Cloudflare.RateLimit("API_RATE_LIMITER", {
      namespaceId: 1001,
      simple: {
        limit: 120,
        period: 60,
      },
    }),
    AUTH_RATE_LIMITER: Cloudflare.RateLimit("AUTH_RATE_LIMITER", {
      namespaceId: 1003,
      simple: {
        limit: 10,
        period: 60,
      },
    }),
    IDENTITY_CREATION_RATE_LIMITER: Cloudflare.RateLimit("IDENTITY_CREATION_RATE_LIMITER", {
      namespaceId: 1002,
      simple: {
        limit: 10,
        period: 60,
      },
    }),
  },
  dev: {
    port: 3000,
  },
});

export type ServerEnv = Cloudflare.InferEnv<typeof server>;

export default Alchemy.Stack(
  "nymveil",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const serverWorker = yield* server;
    // _worker.js is a shim importing outside its directory, so it must be bundled
    const webWorker = yield* Cloudflare.Website.StaticSite("web", {
      cwd: "../../apps/web",
      command: "bun run build",
      // Rebuild shared workspace dependencies until Alchemy has a workspace-aware default memo.
      memo: false,
      outdir: ".svelte-kit/cloudflare",
      main: "../../apps/web/.svelte-kit/cloudflare/_worker.js",
      compatibility: {
        flags: ["nodejs_compat"],
      },
      env: {
        PUBLIC_SERVER_URL: serverWorker.url.as<string>(),
        // Service binding for the /api proxy: requests stay inside Cloudflare,
        // so the API still sees the caller's cf-connecting-ip.
        SERVER: serverWorker,
      },
      dev: {
        command: "bun run dev:bare",
        url: "http://localhost:5173",
      },
    });

    return {
      web: webWorker.url,
      server: serverWorker.url,
    };
  }),
);
