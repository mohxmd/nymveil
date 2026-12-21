# Self-hosting

Nymveil deploys to your own Cloudflare account with the Alchemy stack in
`packages/infra/alchemy.run.ts`. One deploy creates the API Worker, the
dashboard, and their bindings.

## Requirements

- A Cloudflare account with a domain on Cloudflare DNS
- A [Turso](https://turso.tech/) database URL and auth token
- [Bun](https://bun.sh/) and this repository, with `bun install` done

## 1. Configure

Values are declared in the `.env.schema` files and validated by
[varlock](https://varlock.dev) before anything deploys. Put production values
in gitignored `.env.production.local` files (or a varlock secrets plugin).

| Variable                     | Description                                           |
| ---------------------------- | ----------------------------------------------------- |
| `DATABASE_URL`               | Turso/libSQL database URL                             |
| `DATABASE_AUTH_TOKEN`        | Database auth token                                   |
| `BETTER_AUTH_SECRET`         | Auth signing secret, at least 32 characters           |
| `CORS_ORIGIN`                | The dashboard's exact HTTPS origin                    |
| `DESTINATION_ENCRYPTION_KEY` | Base64 32-byte key that encrypts provider credentials |
| `CLOUDFLARE_API_TOKEN`       | Cloudflare token for Alchemy (or `alchemy login`)     |
| `CLOUDFLARE_ACCOUNT_ID`      | Cloudflare account to deploy to                       |

`apps/server/.env.schema` shows how to generate each secret.
`BETTER_AUTH_URL` and the dashboard's `PUBLIC_SERVER_URL` are derived from the
deployed Worker, so do not set them by hand.

Store `DESTINATION_ENCRYPTION_KEY` somewhere safe. Losing it makes every saved
Discord and Telegram credential unreadable.

## 2. Migrate the database

```bash
bun run db:migrate
```

Always use the checked-in migrations in production, never `db:push`.

## 3. Deploy

```bash
bun install --frozen-lockfile
bun run check && bun run test && bun run build
APP_ENV=production bun run deploy
```

The deploy creates:

- `server`: the API Worker with the `email` and `scheduled` handlers and three
  rate limiters (API, auth, identity creation)
- `web`: the SvelteKit dashboard, which reaches the API over a service binding
  so rate limits see each visitor's real IP

Record the API and dashboard URLs from the output.

## 4. Route email to Nymveil

1. In the dashboard, add your domain and publish the TXT record it shows
   (`_nymveil-challenge.<domain>`). Verify it.
2. In Cloudflare, enable Email Routing for the domain and accept the DNS
   records it adds.
3. Create a routing rule (or catch-all) that sends mail to the `server` Worker.
4. Create an identity, add a destination, and send it a test message.

## Check the deployment

- Sign in to the dashboard and confirm the session persists.
- `GET /` on the API returns `OK`.
- A test message to an active identity arrives; one to an unknown or torched
  identity is discarded.
- Logs contain no message content, credentials, or tokens.

## Troubleshooting

| Symptom                   | Check                                                                      |
| ------------------------- | -------------------------------------------------------------------------- |
| Database connection fails | `DATABASE_URL`, `DATABASE_AUTH_TOKEN`                                      |
| Sign-in does not persist  | `CORS_ORIGIN` matches the dashboard origin exactly; HTTPS in production    |
| API returns `503`         | The rate-limit bindings were provisioned; limiters fail closed             |
| Mail does not arrive      | Email Routing DNS, the routing rule targets the Worker, identity is active |
| Discord or Telegram fails | The destination's credentials and the recorded error code in the dashboard |
| Migration fails           | Run `drizzle-kit check`; never edit an applied migration                   |

## Upgrading and rolling back

To upgrade, pull the new version, run `bun run db:migrate`, then deploy. To
roll back, deploy the last known-good commit. Never reverse an applied
migration; migrations stay compatible with the previous release, and fixes go
forward. If a secret may have leaked, rotate it before restoring traffic.

`bun run destroy` deletes the whole stack. Use it only on development or
preview environments.
