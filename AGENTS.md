# AGENTS.md

Conventions for anyone changing this repository, human or AI. Follow the
patterns already in the code; when this file and the code disagree, fix one of
them in the same change.

## Commands

```bash
bun run check   # format check, lint, UI rules, type checks: must pass
bun run test    # all tests: must pass
bun run format  # fix formatting
```

Run a single workspace's tests from its folder, for example
`cd apps/server && bun test ./src ./tests`.

## Layout

```text
apps/server/src/
  index.ts      Worker entry point: wires dependencies, exports fetch/email/scheduled
  app.ts        Hono app: middleware and module routers
  modules/      One folder per HTTP feature: model.ts, routes.ts, service.ts, index.ts
  inbound/      Inbound email pipeline: adapter → routing → parser → notifications
  outbound/     Limits on sending, and the queue of bounces and spam complaints
  jobs/         Scheduled jobs
  lib/          Helpers with no domain knowledge (crypto, streams, errors)
  middleware/   Auth and rate limiting
apps/web/       SvelteKit dashboard; read docs/web.md before adding a screen
apps/docs/      Astro website: landing page, user docs (src/content/docs), and
                the UI showcase (/ui)
apps/forwarder/ Worker people deploy to their own Cloudflare account. Copied there
                on its own, so it can't import from the workspace
packages/
  core/         Domain rules. No framework, database, or provider imports
  db/           Drizzle schema, migrations, createTestDb()
  email/        Emails Nymveil sends (React Email) and their delivery providers
  notifications/  Standalone notification providers, publishable on its own
  ui/           Svelte components and theme; read its README before changing one
  auth/ infra/ config/
```

## Rules

**Dependencies point inward.** `core` imports nothing from other workspaces.
`apps/server` composes everything. Product rules (lifecycle, routing
decisions, retention) belong in `core` as pure functions.

**Packages.** Make one when the code does a single job that can be described
without Nymveil's screens or routes, and another project could use it by
changing only settings or branding. Everything else is a folder.

**Imports.** Use `#` subpath imports across folders in `apps/server`
(`#lib/crypto`, `#modules/destination/credentials`) and relative imports inside
a folder. Import order is enforced by the linter.

**Factories, not classes.** Services and pipeline stages are `createX(...)`
functions returning plain objects. Entry-point handlers and the app take a
single dependencies object (`createApp({ ... })`). Service types are
`ReturnType<typeof createXService>`.

**Types live with their owner.** A type used by one file stays in that file. A
folder's `types.ts` holds contracts shared by several files and imports only
from other workspaces, never from its siblings.

**Validation at the edge.** HTTP input is validated by the Zod schemas in each
module's `model.ts`. Expected failures throw `NymveilError` from `core` with a
message that is safe to show clients.

**Tests.** Use `bun:test`. Unit tests sit next to the code as `*.test.ts`;
cross-module tests go in `apps/server/tests`. Database tests use
`createTestDb()` from `@nymveil/db/testing`, which applies the real migrations.

**Migrations.** Generate them with `drizzle-kit generate` and read the SQL. D1
always enforces foreign keys and ignores `PRAGMA foreign_keys=OFF`, so never
rebuild (drop and recreate) a table that others reference: dropping it fails on
`RESTRICT` and silently deletes child rows on `CASCADE`. Add columns with
`ALTER TABLE ... ADD` instead, and change the design if a column must lose
`NOT NULL`.

**Comments explain why, not what.** Skip comments that restate the code.

**Commits.** Conventional Commits, short and lowercase:
`refactor(server): split inbound routing`.

## Security

Read [SECURITY.md](./SECURITY.md) before touching inbound email, credentials,
auth, or logging. In short: email content is untrusted, never log message
content or secrets, always check ownership server-side, and escape
sender-controlled text for each destination's format.
