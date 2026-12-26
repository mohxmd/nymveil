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
                      ├── @nymveil/mcp ────> @nymveil/core
                      └── Cloudflare Worker runtime
```

Dependencies point inward. `@nymveil/core` imports no other workspace and knows
nothing about HTTP, SQL, Cloudflare, or providers. `@nymveil/notifications` is
standalone and publishable on its own; it knows nothing about identities.

## Packages

| Workspace                | Owns                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `@nymveil/core`          | Identity lifecycle, address and message rules, routing decisions, cleanup, error codes |
| `@nymveil/db`            | Drizzle schema, D1 migrations, test database helper                                    |
| `@nymveil/notifications` | Discord, Telegram, Slack, email, and webhook transports with retries and timeouts      |
| `@nymveil/auth`          | Better Auth configuration, including OAuth for MCP clients                             |
| `@nymveil/mcp`           | MCP tools for agents, written against a small backend interface                        |
| `@nymveil/ui`            | Svelte components, tokens, and base styles; no product code                            |
| `apps/server`            | HTTP API, Worker entry points, inbound pipeline, composition                           |
| `apps/forwarder`         | Worker for a domain owner's own Cloudflare account; passes mail to `/api/inbound`      |
| `apps/web`               | SvelteKit dashboard; calls the API and holds no domain logic                           |
| `apps/docs`              | Astro website: landing page and user docs                                              |
| `packages/infra`         | Alchemy stack that deploys the server, the dashboard, and bindings                     |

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

`account/` is the exception: Better Auth serves its routes, so it only holds the
sign-in providers and account deletion.

Routes are chained so their types build up into `AppType`, which the dashboard
uses as a typed RPC client. The API serves its OpenAPI spec at `/openapi.json`
and an interactive reference at `/docs`.

A **shared domain** is an ordinary domain its owner (the operator) has verified,
listed in `SHARED_MAIL_DOMAINS`. Every account may create identities on it.
Core decides who may use a domain and which limits apply (`canUseDomain`,
`isLimitedSharedUse`); the owner is never limited by these on their own domain.
`MAX_INBOUND_PER_DAY` limits all mail of an account, on any domain, and
`MAX_STORAGE_MB` how much of it is kept, added up from its messages. Daily
limits use the `usage_counter` table, one atomic upsert per event, because
Cloudflare's rate limiter only has short windows.

Every request is made by a **caller**: a signed-in user (session cookie), one of
their API keys (`Authorization: Bearer nv_…`), or, on `/mcp` only, an app they
connected over OAuth. The middleware resolves it once per request. Identity and
message services take the caller, so an `own`-scoped key or app only ever sees
identities it created and their mail. API keys cannot manage keys or apps, and `own` keys are limited to identities,
messages, the domain list, and MCP.

`@nymveil/mcp` defines the agent tools against a `NymveilBackend` interface and
knows nothing about HTTP or the database. `apps/server/src/mcp` binds that
interface to the services for the current caller and serves it at `/mcp` over
stateless streamable HTTP. The dashboard proxies `/mcp` and the OAuth discovery
documents, so an app and the page where its user signs in share one address.
Better Auth issues the tokens; `modules/connected-app` checks on every request
that the user still allows the app, and lists and disconnects apps. The same package could later run as a local stdio
server backed by an HTTP client.

### Inbound email

```text
cloudflare-adapter ──┐
http-adapter ────────┴──> processor ──> routing        (identity active? owned domain? destinations?)
                              │
                              ├──> parser         (strict size limits; headers, preview, raw bytes)
                              ├──> messages       (inbox: encrypt ──> R2, metadata ──> D1)
                              └──> notifications  (one attempt per destination) ──> notifier
```

1. An adapter normalizes the message. `cloudflare-adapter` takes mail for domains
   in the Cloudflare account that runs Nymveil. `http-adapter` is
   `POST /api/inbound`, for a Worker in the account of a domain's owner: its
   forwarding key delivers mail for that one domain only.
2. Routing loads the identity and lets `core` decide. Unknown, expired, and
   torched identities are rejected **before** the message body is read. It also
   notes when mail last arrived for a verified domain, which is what the
   dashboard's "Receiving mail" is based on.
3. The parser reads the message once, within size, header, and MIME nesting
   limits, and returns its headers, a short text preview, and the raw bytes.
4. If the identity routes to the inbox, the raw email is encrypted with
   `MESSAGE_ENCRYPTION_KEY` and written to R2, then its metadata row is
   inserted. Both are keyed by a hash of the message and identity, so a retry
   stores it once. A storage failure throws before any notification is sent.
5. Notifications go to every other destination. They claim a hashed idempotency
   key per message, identity, and destination before sending, so Worker retries
   never notify twice. One failing destination never blocks the others.
6. Each provider gets two bounded retries with a five-second timeout for
   transient failures. After that the attempt is recorded as `failed` with a
   provider-neutral error code and is not retried automatically; a durable
   queue is required before cross-event retries are safe. The code comes from
   the provider's HTTP status or error type, never from response text, which
   the remote server controls: 401, 403, 404 and 410 mean the user must fix the
   destination (`configuration_error`), 429 is `provider_rate_limited`, 5xx is
   `provider_unavailable`.

The raw email is passed only to the message store. Only the outcome is logged,
never addresses or content.

### Scheduled cleanup

Runs hourly in bounded batches: marks due identities as expired, deletes
expired messages (R2 object first, then the row), deletes expired identities
and completed notification records after the retention period, and never
deletes torched identities. An identity is deleted only once its messages are
gone, so no R2 object loses its row. An R2 lifecycle rule removes any object
older than 31 days as a backstop.

## Data model

```text
user ─┬─< domain ──< identity ──< identity_destination >── destination ─┐
      │                  │                                                │
      │                  ├──< message ···> R2 object (encrypted raw email)│
      └──────────────────┴──< notification_attempt (per identity × destination)
                                                destination_configuration ┘ (encrypted)
```

| Table                       | Purpose                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| `domain`                    | A user's custom domain and its TXT verification state              |
| `identity`                  | An address on a verified domain: label, status, expiry             |
| `destination`               | Where messages go: the inbox, Discord, Telegram, webhook           |
| `destination_configuration` | Provider credentials, AES-256-GCM encrypted                        |
| `identity_destination`      | Which destinations each identity uses                              |
| `notification_attempt`      | Notification outcome per message and destination                   |
| `message`                   | Inbox metadata; `direction` is ready for sent mail                 |
| `api_key`                   | Agent and script keys: SHA-256 hash, scope, expiry                 |
| `retired_address`           | Hashes of deleted names from shared domains, never given out again |
| `usage_counter`             | Daily usage per user, for shared-domain limits                     |

The schema in `packages/db/src/schema` is the source of truth.

**Invariants**

- An identity address is unique forever. Torched addresses are never reused.
- Identity status is `active`, `expired`, or `torched`. An expired identity can be
  given a new expiry until cleanup deletes it; torching is permanent.
- Messages route only to destinations that are enabled, owned by the identity's
  user, and explicitly selected for that identity. Nothing is broadcast.
- Each user has exactly one inbox destination, created by the system. New
  identities are attached to it; users can detach or disable it, but not
  delete it.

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
