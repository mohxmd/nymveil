# Architecture

Nymveil keeps its product rules in a small, framework-free core and treats
everything else (Cloudflare, the database, notification providers) as
replaceable adapters.

## Dependency direction

```text
apps/web ──HTTP──> apps/server ──────> @nymveil/core
                      │                    ^
                      ├── @nymveil/db ─────┘ (record types)
                      ├── @nymveil/auth
                      ├── @nymveil/notifications
                      └── Cloudflare Worker runtime
```

Dependencies point inward. `@nymveil/core` imports no other workspace and knows
nothing about HTTP, SQL, Cloudflare, or providers. `@nymveil/notifications` is
standalone and publishable on its own; it knows nothing about identities.

## Packages

| Workspace                | Owns                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `@nymveil/core`          | Identity lifecycle, address rules, inbound routing decisions, cleanup policy, error codes |
| `@nymveil/db`            | Drizzle schema, D1 migrations, test database helper                                       |
| `@nymveil/notifications` | Discord, Telegram, Slack, email, and webhook transports with retries and timeouts         |
| `@nymveil/auth`          | Better Auth configuration                                                                 |
| `apps/server`            | HTTP API, Worker entry points, inbound pipeline, composition                              |
| `apps/web`               | SvelteKit dashboard; calls the API and holds no domain logic                              |
| `packages/infra`         | Alchemy stack that deploys the server, the dashboard, and bindings                        |

## Server

The Worker exports three entry points from `apps/server/src/index.ts`, which is
also the only place dependencies are wired together:

| Entry point | Trigger                  | Code                 |
| ----------- | ------------------------ | -------------------- |
| `fetch`     | HTTP requests            | `app.ts`, `modules/` |
| `email`     | Cloudflare Email Routing | `inbound/`           |
| `scheduled` | Cron                     | `jobs/`              |

### HTTP API

Each feature in `modules/` has the same four files:

- `model.ts`: Zod schemas for requests and responses (they also generate the OpenAPI spec)
- `routes.ts`: route definitions
- `service.ts`: business operations, ownership checks, database access
- `index.ts`: the Hono router that connects routes to the service

Routes are chained so their types build up into `AppType`, which the dashboard
uses as a typed RPC client. The API serves its OpenAPI spec at `/openapi.json`
and an interactive reference at `/docs`.

### Inbound email

```text
cloudflare-adapter ──> processor ──> routing        (identity active? owned domain? destinations?)
                           │
                           ├──> parser         (headers only, strict size limits)
                           └──> notifications  (one attempt per destination) ──> notifier
```

1. The adapter normalizes the Cloudflare message.
2. Routing loads the identity and lets `core` decide. Unknown, expired, and
   torched identities are rejected **before** the message body is read.
3. The parser reads headers within size, header, and MIME nesting limits.
4. Notifications claim a hashed idempotency key per message, identity, and
   destination before sending, so Worker retries never notify twice. One
   failing destination never blocks the others.
5. Each provider gets two bounded retries with a five-second timeout for
   transient failures. After that the attempt is recorded as `failed` with a
   provider-neutral error code and is not retried automatically; a durable
   queue is required before cross-event retries are safe.

Only the outcome is logged, never addresses or content.

### Scheduled cleanup

Runs hourly in bounded batches: marks due identities as expired, deletes
expired identities and completed notification records after the retention
period, and never deletes torched identities.

## Data model

```text
user ─┬─< domain ──< identity ──< identity_destination >── destination ─┐
      │                  │                                                │
      └──────────────────┴──< notification_attempt (per identity × destination)
                                                destination_configuration ┘ (encrypted)
```

| Table                       | Purpose                                                |
| --------------------------- | ------------------------------------------------------ |
| `domain`                    | A user's custom domain and its TXT verification state  |
| `identity`                  | An address on a verified domain: label, status, expiry |
| `destination`               | Where messages go: dashboard, Discord, Telegram        |
| `destination_configuration` | Provider credentials, AES-256-GCM encrypted            |
| `identity_destination`      | Which destinations each identity uses                  |
| `notification_attempt`      | Notification outcome per message and destination       |

The schema in `packages/db/src/schema` is the source of truth.

**Invariants**

- An identity address is unique forever. Torched addresses are never reused.
- Identity status is `active`, `expired`, or `torched`. Torching is permanent.
- Messages route only to destinations that are enabled, owned by the identity's
  user, and explicitly selected for that identity. Nothing is broadcast.

### Naming conventions

Database names are lowercase `snake_case` and include the owning table:

```text
idx_<table>_<columns>    uidx_<table>_<columns>    pk_<table>
fk_<table>_<column>_<referenced_table>    chk_<table>_<rule>
```

TypeScript keys stay camelCase; Drizzle maps them to snake_case columns.

## Decision rules

When a design choice is unclear:

1. Prefer explicit user configuration over implicit behavior.
2. Reject invalid or unsafe input before any provider call.
3. Keep product rules out of infrastructure code.
4. Keep less data.
5. Make irreversible actions obvious and permanent.
6. Never trade ownership isolation for convenience.
