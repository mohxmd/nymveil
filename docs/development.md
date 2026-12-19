# Development Guide

This guide covers local development for Nymveil. Use Bun for all repository
commands; the repository pins the expected version in the root `package.json`.

## Prerequisites

- Bun
- Turso CLI for the local libSQL development server
- Git

Cloudflare access is not required for core, database, or web development. It is
required when running the Alchemy deployment stack.

## Setup

From the repository root:

```bash
bun install
```

### Environment variables

Environment variables are managed with [varlock](https://varlock.dev). Each app
declares its variables, types, defaults, and sensitivity in a committed
`.env.schema`:

| Schema                       | Purpose                                                   |
| ---------------------------- | --------------------------------------------------------- |
| `.env.schema`                | Shared `APP_ENV` flag (auto-detected; override to change) |
| `apps/server/.env.schema`    | Server Worker values, uploaded by Alchemy                 |
| `apps/web/.env.schema`       | Public dashboard values, inlined at build time            |
| `packages/infra/.env.schema` | Alchemy/Cloudflare credentials; imports the server schema |

Non-secret local defaults (local database URL, CORS origin, server URL) are
already in the schemas. Only secrets need setting. Create the gitignored
`apps/server/.env.local` and let varlock prompt for each value and store it
encrypted on your machine:

```dotenv
BETTER_AUTH_SECRET=varlock(prompt)
DESTINATION_ENCRYPTION_KEY=varlock(prompt)
```

Then run `bun x varlock load --path apps/server/` to enter the values and
validate the config. Sensitive values are masked in the output; use
`bun x varlock reveal <NAME>` to view one. Generation commands for each secret
are in the comments of `apps/server/.env.schema`.

Never commit `.env` or `.env.local` files. Never put real values in a
`.env.schema`.

## Local database

Start the local Turso/libSQL server in one terminal:

```bash
bun run db:local
```

It listens on port `8080` by default and persists data in
`packages/db/local.db`. In another terminal, apply the checked-in migration
history:

```bash
bun run db:migrate
```

The local database file is ignored by Git. To inspect it, use:

```bash
bun run db:studio
```

Use `bun run db:generate` only after changing a Drizzle schema. Review the
generated SQL and migration metadata before committing it. Prefer migrations
over `db:push` when testing the real production workflow.

## Development commands

| Command           | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `bun run dev`     | Start the configured workspace development processes |
| `bun run dev:web` | Start the SvelteKit web application directly         |
| `bun run check`   | Run formatting/lint checks and all type checks       |
| `bun run test`    | Run core, server, database, and notification tests   |
| `bun run build`   | Build the Worker and SvelteKit applications          |
| `bun run format`  | Format repository files                              |
| `bun run lint`    | Run repository lint checks                           |

The Alchemy development stack starts the local Worker and its configured web
development process. If you run the web app directly, do not start a second web
server on the same port.

## Working with changes

Before opening a pull request:

```bash
bun run check
bun run test
bun run build
```

For database changes, also run:

```bash
bun x drizzle-kit check --config drizzle.config.ts
```

Run that command from `packages/db`. Keep schema changes, generated SQL, and
migration metadata in the same focused change.

Do not place real credentials, message content, provider configuration, or
session tokens in tests, fixtures, logs, issues, or pull requests.

## Further reading

- [Deployment and operations](./deployment.md)
- [Architecture boundaries](./architecture.md)
- [Security and privacy baseline](./security-privacy.md)
- [Drizzle migration guide](https://orm.drizzle.team/docs/drizzle-kit-migrate)
