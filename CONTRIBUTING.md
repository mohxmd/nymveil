# Contributing to Nymveil

Thanks for helping. This guide covers local setup, the checks every change must
pass, and how to open a pull request. Code conventions live in
[AGENTS.md](./AGENTS.md); read it before your first change.

## Setup

Requirements:

- [Bun](https://bun.sh/) (the version is pinned in the root `package.json`)
- Git

Cloudflare access is only needed to deploy, not to develop.

```bash
bun install
```

### Secrets

Environment variables are declared and validated with
[varlock](https://varlock.dev). Each app commits a `.env.schema` with types,
defaults, and sensitivity; local defaults are already filled in.

| Schema                       | Purpose                                   |
| ---------------------------- | ----------------------------------------- |
| `.env.schema`                | Shared `APP_ENV` flag                     |
| `apps/server/.env.schema`    | Worker values, uploaded by Alchemy        |
| `apps/web/.env.schema`       | Public dashboard values, inlined at build |
| `packages/infra/.env.schema` | Cloudflare credentials for deploying      |

Only secrets need setting. Create the gitignored `apps/server/.env.local`:

```dotenv
BETTER_AUTH_SECRET=varlock(prompt)
DESTINATION_ENCRYPTION_KEY=varlock(prompt)
MESSAGE_ENCRYPTION_KEY=varlock(prompt)
```

Then run `bun x varlock load --path apps/server/` to enter and validate them.
The comments in `apps/server/.env.schema` show how to generate each value.
Never commit `.env` files or put real values in a `.env.schema`.

### Local database

`bun run dev` creates a local D1 database and applies every migration before
the Worker starts. The data stays on your machine; nothing is created in your
Cloudflare account.

### Accounts

Sign-up is open in development. To become the operator, enter `development-setup` under
**Settings → Profile**. To see what a new self-hosted copy shows, set `OPEN_SIGNUP=false` in
`apps/server/.env.local` and start with an empty database.

### Email

`bun run dev` never delivers mail. Password reset and verification emails are saved as
`.eml` files in `packages/infra/.alchemy/local/email`; open one to get its link.

## Commands

| Command                       | Purpose                                 |
| ----------------------------- | --------------------------------------- |
| `bun run dev`                 | Start the API Worker and dashboard      |
| `bun run dev:web`             | Start only the SvelteKit dashboard      |
| `bun run dev:docs`            | Start the website and docs              |
| `bun run check`               | Format check, lint, UI rules, and types |
| `bun run test`                | Run every workspace's tests             |
| `bun run mail:test <address>` | Send sample mail to a local identity    |
| `bun run build`               | Build the Worker, dashboard and website |
| `bun run format`              | Format the repository                   |

## Database changes

1. Change the Drizzle schema in `packages/db/src/schema`.
2. Run `bun run db:generate` and review the generated SQL.
3. From `packages/db`, run `bun x drizzle-kit check --config drizzle.config.ts`.
4. Commit the schema, SQL, and migration metadata together.

Alchemy applies new migrations to D1 on the next `bun run dev` or deploy.
Never edit a migration that has already been applied.

D1 always enforces foreign keys, so a generated `PRAGMA foreign_keys=OFF` may
have no effect there. Review any migration that rebuilds a table other tables
reference: dropping it can cascade to their rows.

Tests run against an in-memory libSQL database (the same SQLite engine) with
foreign keys on, so they catch the same constraint errors as D1.

## Pull requests

1. Open or find an issue first for anything beyond a small fix.
2. Keep each pull request focused on one change.
3. Add or update tests for behavior changes.
4. Run `bun run check`, `bun run test`, and `bun run build` before pushing.
5. Explain non-obvious design decisions in the description.

Commit subjects follow [Conventional Commits](https://www.conventionalcommits.org/),
short and lowercase: `fix(notifications): escape slack mrkdwn by default`.

Never put real credentials, real email content, provider configuration, or
session tokens in code, tests, fixtures, logs, issues, or pull requests.

## Security

Do not report vulnerabilities in public issues. See [SECURITY.md](./SECURITY.md).
