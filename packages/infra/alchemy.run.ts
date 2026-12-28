import "varlock/auto-load";
import * as Alchemy from "alchemy";
import * as Cloudflare from "alchemy/Cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";

// Child processes (the web build) would otherwise reuse this resolved env and
// ignore the deployed PUBLIC_SERVER_URL that Alchemy passes them.
delete process.env.__VARLOCK_ENV;

// The website has no Worker code to give bindings to, so its build reads this from the environment.
process.env.PUBLIC_DASHBOARD_URL = process.env.CORS_ORIGIN;

const siteUrl = process.env.PUBLIC_SITE_URL ? new URL(process.env.PUBLIC_SITE_URL) : undefined;

// Cloudflare's own log of each request holds IP addresses, inbox searches, and the address that
// each email was sent to. The Workers log what is needed themselves.
const observability = { enabled: true, logs: { enabled: true, invocationLogs: false } };

const optionalSecret = (name: string) =>
  Config.redacted(name).pipe(Config.withDefault(Redacted.make("")));

export const server = Cloudflare.Worker("server", {
  main: "../../apps/server/src/index.ts",
  crons: ["0 * * * *"],
  observability,
  compatibility: {
    flags: ["nodejs_compat"],
  },
  env: {
    DB: Cloudflare.D1.Database("DB", { migrationsDir: "../db/src/migrations" }),
    MESSAGES: Cloudflare.R2.Bucket("MESSAGES", {
      lifecycleRules: [
        {
          // Backstop only: the hourly cleanup deletes messages at 30 days. This catches
          // objects whose rows were removed another way, such as a deleted account.
          id: "expire-orphaned-messages",
          prefix: "messages/",
          deleteObjectsTransition: {
            condition: { type: "Age", maxAge: 31 * 24 * 60 * 60 },
          },
        },
      ],
    }),
    // `alchemy dev` saves sent mail under .alchemy/local/email instead of delivering it.
    EMAIL: Cloudflare.Email.SendEmail("EMAIL"),
    EMAIL_FROM: Config.string("EMAIL_FROM").pipe(Config.withDefault("")),
    SENDING_DOMAINS: Config.string("SENDING_DOMAINS").pipe(Config.withDefault("")),
    EVERYONE_CAN_SEND: Config.string("EVERYONE_CAN_SEND").pipe(Config.withDefault("false")),
    MAX_OUTBOUND_PER_DAY: Config.string("MAX_OUTBOUND_PER_DAY").pipe(Config.withDefault("50")),
    SHARED_MAX_OUTBOUND_PER_DAY: Config.string("SHARED_MAX_OUTBOUND_PER_DAY").pipe(
      Config.withDefault("10"),
    ),
    SETUP_CODE: Config.redacted("SETUP_CODE"),
    OPEN_SIGNUP: Config.string("OPEN_SIGNUP").pipe(Config.withDefault("false")),
    CORS_ORIGIN: Config.string("CORS_ORIGIN"),
    PUBLIC_SITE_URL: Config.string("PUBLIC_SITE_URL").pipe(Config.withDefault("")),
    BETTER_AUTH_SECRET: Config.redacted("BETTER_AUTH_SECRET"),
    DESTINATION_ENCRYPTION_KEY: Config.redacted("DESTINATION_ENCRYPTION_KEY"),
    MESSAGE_ENCRYPTION_KEY: Config.redacted("MESSAGE_ENCRYPTION_KEY"),
    // OAuth apps for social sign-in. Empty means the provider is not offered.
    GITHUB_CLIENT_ID: Config.string("GITHUB_CLIENT_ID").pipe(Config.withDefault("")),
    GITHUB_CLIENT_SECRET: optionalSecret("GITHUB_CLIENT_SECRET"),
    DISCORD_CLIENT_ID: Config.string("DISCORD_CLIENT_ID").pipe(Config.withDefault("")),
    DISCORD_CLIENT_SECRET: optionalSecret("DISCORD_CLIENT_SECRET"),
    // Cloudflare Turnstile, which checks sign-ups for bots. Empty turns it off.
    TURNSTILE_SITE_KEY: Config.string("TURNSTILE_SITE_KEY").pipe(Config.withDefault("")),
    TURNSTILE_SECRET_KEY: optionalSecret("TURNSTILE_SECRET_KEY"),
    // Empty means unlimited.
    MAX_STORAGE_MB: Config.string("MAX_STORAGE_MB").pipe(Config.withDefault("")),
    MAX_INBOUND_PER_DAY: Config.string("MAX_INBOUND_PER_DAY").pipe(Config.withDefault("")),
    // Shared mail domains and their limits. Empty means none, and no limits.
    SHARED_MAIL_DOMAINS: Config.string("SHARED_MAIL_DOMAINS").pipe(Config.withDefault("")),
    SHARED_MAX_IDENTITIES: Config.string("SHARED_MAX_IDENTITIES").pipe(Config.withDefault("")),
    SHARED_MAX_CHOSEN_NAMES: Config.string("SHARED_MAX_CHOSEN_NAMES").pipe(Config.withDefault("")),
    SHARED_MAX_INBOUND_PER_DAY: Config.string("SHARED_MAX_INBOUND_PER_DAY").pipe(
      Config.withDefault(""),
    ),
    SHARED_MAX_RETENTION_HOURS: Config.string("SHARED_MAX_RETENTION_HOURS").pipe(
      Config.withDefault(""),
    ),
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
    DESTINATION_TEST_RATE_LIMITER: Cloudflare.RateLimit("DESTINATION_TEST_RATE_LIMITER", {
      namespaceId: 1004,
      simple: {
        limit: 5,
        period: 60,
      },
    }),
    REMOTE_IMAGES_RATE_LIMITER: Cloudflare.RateLimit("REMOTE_IMAGES_RATE_LIMITER", {
      namespaceId: 1005,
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
    state: process.env.ALCHEMY_PROFILE === "local" ? Alchemy.localState() : Cloudflare.state(),
  },
  Effect.gen(function* () {
    const serverWorker = yield* server;
    // Cloudflare Email Sending reports bounces and complaints here. Alchemy can't subscribe the
    // queue to them yet, so that is a manual step in the self-hosting guide.
    const deliveryReports = yield* Cloudflare.Queues.Queue("DELIVERY_REPORTS");
    yield* Cloudflare.Queues.Consumer("DELIVERY_REPORTS_CONSUMER", {
      queueId: deliveryReports.queueId,
      scriptName: serverWorker.workerName,
      settings: { maxRetries: 10, retryDelay: 60 },
    });

    const webWorker = yield* Cloudflare.Website.StaticSite("web", {
      cwd: "../../apps/web",
      domain: process.env.WEB_DOMAIN || undefined,
      command: "bun run build",
      // Always rebuild: Alchemy's cache doesn't notice changes in the shared packages.
      memo: false,
      // Where @sveltejs/adapter-cloudflare writes the client assets and the Worker.
      outdir: ".cloudflare/output/v1/workers/default/assets",
      main: "../../apps/web/.cloudflare/output/v1/workers/default/bundle/index.js",
      observability,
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

    const siteWorker = siteUrl
      ? yield* Cloudflare.Website.StaticSite("site", {
          cwd: "../../apps/docs",
          domain: siteUrl.hostname.endsWith(".workers.dev") ? undefined : siteUrl.hostname,
          command: "bun run build",
          memo: false,
          outdir: "dist",
          assets: { notFoundHandling: "404-page" },
        })
      : undefined;

    return {
      web: webWorker.url,
      server: serverWorker.url,
      site: siteWorker?.url,
      deliveryReportsQueue: deliveryReports.queueName,
    };
  }),
);
