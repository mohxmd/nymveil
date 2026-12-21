# Nymveil

> Email identities for humans and AI agents. 🕶️

Nymveil gives every service, project, or agent its own email identity, and lets
you revoke it the moment you stop trusting it.

```text
github-k7x2@yourdomain.com      → your inbox + Telegram
newsletter-p9m4@yourdomain.com  → your inbox, expires in 30 days
signup-agent-a2q8@yourdomain.com → an AI agent, over MCP
```

Read messages in one inbox, get them pushed to Telegram or Discord, or let an
agent receive them programmatically. When an identity starts getting spam, or a
service leaks your address, torch it. Your real inbox never shows up anywhere.

Nymveil is open source and runs on Cloudflare Workers and Email Routing. When
you self-host, your data stays in your own database.

## Why

- **One identity per service.** A leak or spam wave stays contained to one address.
- **Revocable by design.** Expire identities automatically or torch them for good.
  Torched addresses are never reused.
- **Built for agents too.** Agents create identities, wait for verification
  emails, and read codes through MCP, each with its own scoped access.
- **Private by default.** Minimal retention, encrypted credentials, no message
  content in logs.
- **Yours to run.** Self-host on your own Cloudflare account.

## Status

Nymveil is in early development and not production-ready. APIs and database
schemas may change before the first stable release.

| Phase | Focus                                                         | State       |
| ----- | ------------------------------------------------------------- | ----------- |
| 1     | Identities, receiving email (inbox, Telegram, Discord), MCP   | In progress |
| 2     | Sending: reply from an identity, send through the API and MCP | Planned     |

See the [roadmap](./docs/roadmap.md) for details.

## How it works

```text
sender ──> Cloudflare Email Routing ──> Nymveil Worker
                                          ├─ identity active? otherwise discard
                                          ├─ parse within strict size limits
                                          └─ deliver to the identity's destinations
                                               (inbox, Telegram, Discord, webhook)
```

| Package or app           | Responsibility                                            |
| ------------------------ | --------------------------------------------------------- |
| `@nymveil/core`          | Domain rules, with no framework or infrastructure imports |
| `@nymveil/db`            | Drizzle schema and migrations for Turso/libSQL            |
| `@nymveil/notifications` | Notification providers (Discord, Telegram, Slack, ...)    |
| `@nymveil/auth`          | Better Auth configuration                                 |
| `apps/server`            | Hono API and Cloudflare Worker entry points               |
| `apps/web`               | SvelteKit dashboard                                       |
| `packages/infra`         | Alchemy deployment stack for Cloudflare                   |

See [architecture](./docs/architecture.md) for the full picture.

## Quick start

Requirements: [Bun](https://bun.sh/) and the [Turso CLI](https://docs.turso.tech/).

```bash
bun install
bun run db:local     # terminal 1: local database
bun run db:migrate   # terminal 2: apply migrations
bun run dev          # start the API and dashboard
```

The [contributing guide](./CONTRIBUTING.md) covers secrets, tests, and the full
development workflow. To run your own instance, follow
[self-hosting](./docs/self-hosting.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) before
opening a pull request, and report security issues privately as described in
[SECURITY.md](./SECURITY.md).

## License

Nymveil is licensed under the [GNU AGPL v3](./LICENSE). The
`@nymveil/notifications` package is MIT licensed.
