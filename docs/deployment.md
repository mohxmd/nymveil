# Deployment and Operations

Nymveil deploys its Hono API and SvelteKit dashboard through the Alchemy
Cloudflare stack defined in `packages/infra/alchemy.run.ts`. The deployment
creates or updates the Worker, the static website, and the Worker bindings.

## Production prerequisites

- A Cloudflare account with a domain managed by Cloudflare DNS.
- A Turso/libSQL database and its URL and authentication token.
- A strong Better Auth secret stored outside Git.
- An exact HTTPS origin for the dashboard in `CORS_ORIGIN`.
- A verified custom domain prepared for Email Routing.
- A base64-encoded 32-byte `DESTINATION_ENCRYPTION_KEY` stored in deployment
  secret storage. It encrypts provider credentials before they are persisted.

Alchemy can use the authenticated Cloudflare profile. If the account is not
selected automatically, provide it explicitly:

```bash
CLOUDFLARE_ACCOUNT_ID=<cloudflare-account-id> bun run deploy
```

See the [Alchemy Cloudflare authentication guide](https://alchemy.run/guides/cloudflare/)
for account authentication details.

Use the [first-release checklist](./release-checklist.md) for the complete
production gate, smoke tests, and rollback procedure.

## Environment configuration

Values are declared and validated by [varlock](https://varlock.dev).
`packages/infra/alchemy.run.ts` loads `packages/infra/.env.schema`, which
imports `apps/server/.env.schema`, and fails before deploying if anything is
missing or malformed. Alchemy then uploads sensitive values as redacted Worker
secrets. Set production values in gitignored `.env.local` /
`.env.production.local` files (or a varlock secrets plugin), and deploy with
`APP_ENV=production bun run deploy` so that production-only requirements apply:

| Variable                     | Required             | Description                                   |
| ---------------------------- | -------------------- | --------------------------------------------- |
| `DATABASE_URL`               | Yes                  | Turso/libSQL database URL                     |
| `DATABASE_AUTH_TOKEN`        | Yes outside dev/test | Database authentication token                 |
| `BETTER_AUTH_SECRET`         | Yes                  | Private Better Auth signing/encryption secret |
| `CORS_ORIGIN`                | Yes                  | One exact HTTPS dashboard origin              |
| `DESTINATION_ENCRYPTION_KEY` | Yes                  | Base64-encoded 32-byte AES-GCM key            |

Alchemy reads Cloudflare credentials from `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` (declared in `packages/infra/.env.schema`), or from an
`alchemy login` profile.

`BETTER_AUTH_URL` is derived from the deployed API Worker URL. The web site's
`PUBLIC_SERVER_URL` is derived from that same Worker output during the Alchemy
build, so it should not be replaced with a secret or hard-coded production URL
in the repository.

The dashboard reaches the API through its `/api` proxy. Deployed, the proxy
calls the API Worker over the `SERVER` service binding, so the API sees each
visitor's `cf-connecting-ip` and rate-limits per client. Without the binding,
every signed-out visitor would share the web Worker's address and one limit.

The API, auth, and identity-creation rate-limit bindings are provisioned by
Alchemy in the same deploy as the Worker, so they are not configured as
environment strings. The auth limiter allows 10 requests a minute per IP to the
password and email endpoints (sign-in, sign-up, password reset, verification
email) on top of the general API limit. If a limiter call fails at runtime, the
API fails closed with `503`.

Never commit `.env` files, provider tokens, webhook URLs, database tokens, or
authentication secrets. Rotate a credential immediately if it is exposed.

## Database release process

Use the checked-in migration history for production. Do not use `db:push` as a
production deployment shortcut.

1. Generate a migration after a schema change:

   ```bash
   bun run db:generate
   ```

2. Review the SQL and generated metadata.
3. Verify the migration history:

   ```bash
   cd packages/db
   bun x drizzle-kit check --config drizzle.config.ts
   cd ../..
   ```

4. Apply the migrations to the intended Turso database:

   ```bash
   bun run db:migrate
   ```

5. Deploy the application:

   ```bash
   bun run deploy
   ```

Drizzle's migration command applies only migrations not already recorded in the
database. [Drizzle migration documentation](https://orm.drizzle.team/docs/drizzle-kit-migrate)

## Cloudflare deployment

Run the preflight checks before deploying:

```bash
bun install --frozen-lockfile
bun run check
bun run test
bun run build
```

Deploy the Alchemy stack:

```bash
bun run deploy
```

The stack currently contains:

- `server`: the Hono API Worker with scheduled cleanup and rate-limit bindings.
- `web`: the SvelteKit Cloudflare site, built with the deployed server URL.

Alchemy creates immutable Worker versions for deployments and manages the
resource relationships defined in `alchemy.run.ts`. Review the deployment
output and record the API and dashboard URLs for the environment.

## Custom-domain email routing

Domain ownership and Cloudflare Email Routing are separate setup steps. In the
dashboard, add the domain and publish the Nymveil TXT challenge shown by the
domain setup card. Verify it before creating identities. Then, in Cloudflare's
Email Routing configuration:

1. Onboard the custom domain in Cloudflare Email Routing.
2. Complete the DNS records and domain verification shown by Cloudflare. Cloudflare manages the routing MX and related mail records.
3. Create a routing rule that targets the Nymveil Worker.
4. Send a test message to a known active identity.
5. Confirm that unknown, expired, and torched identities are discarded without
   permanent message storage.

Nymveil's TXT challenge is named `_nymveil-challenge.<domain>` and is distinct
from Cloudflare's Email Routing records. Keep the challenge token private and
do not log it.

Cloudflare routes mail to Workers through the Worker's `email` handler. The
deployed entrypoint now exports that handler and composes recipient routing,
bounded parsing, and delivery orchestration. Production activation still
requires destination provisioning, provider configuration, Cloudflare routing,
and an end-to-end deployment test. See Cloudflare's [Workers email handler
documentation](https://developers.cloudflare.com/email-service/api/route-emails/email-handler/).

Do not expose a public email webhook as a substitute without adding provider
signature or secret-token verification first.

## Discord and Telegram delivery

The reusable notification package supports Discord and Telegram, and the
application resolves each destination's encrypted provider configuration at
delivery time. When enabled:

- Store the destination encryption key in protected deployment secret storage.
- Provider credentials are encrypted before they are persisted; only safe
  destination references are stored in the public destination metadata row.
- Never return or log provider credentials or decrypted configuration.
- Test each provider independently because one failed destination must not stop
  another selected destination.

Provider-specific credentials are submitted through the authenticated
destination-management API and are not configured as global Worker variables.

## Operational checks

After deployment:

- Open the dashboard and verify authentication and session cookies.
- Confirm the dashboard origin matches `CORS_ORIGIN` exactly.
- Check `/` on the API Worker for a basic health response.
- Verify rate-limit bindings exist and are not failing closed unexpectedly.
- Run a database-backed identity creation and ownership check.
- Check scheduled cleanup execution and failure visibility.
- Send a test inbound message only after the Worker email handler is deployed.
- Confirm logs contain no message bodies, credentials, tokens, or raw MIME data.

## Troubleshooting

| Symptom                                       | Checks                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| SvelteKit says `PUBLIC_SERVER_URL` is missing | The default is in `apps/web/.env.schema`; run web scripts through `bun run` so `varlock run` loads it.                 |
| Database connection fails                     | Check `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, and whether the Turso dev server is running locally.                      |
| Authentication does not persist               | Check `CORS_ORIGIN`, the dashboard origin, HTTPS in production, and browser cookie policy.                             |
| API returns `503` about request protection    | Verify all three Alchemy rate-limit bindings were provisioned.                                                         |
| Migration fails                               | Run `drizzle-kit check`, inspect the applied migration history, and do not edit an already-applied migration.          |
| Mail does not arrive                          | Verify Cloudflare Email Routing DNS, the Worker target, an exported `email` handler, and the recipient identity state. |
| Provider delivery fails                       | Check protected credentials, destination selection, provider limits, and the safe delivery metadata/error category.    |

## Destructive operations

`bun run destroy` removes the Alchemy-managed stack. Use it only for an
explicitly identified development or preview environment after confirming the
target account and state. Never use it as a production troubleshooting step.

## Application rollback

Rollback is performed by deploying the last known-good application commit:

```bash
bun install --frozen-lockfile
bun run check
bun run test
bun run build
bun run deploy
```

Do not reverse an already-applied database migration as part of an application
rollback. Migrations must remain compatible with the previous application
version, or a reviewed forward migration must be prepared first. If a secret or
provider credential may have been exposed, rotate it before restoring traffic.
