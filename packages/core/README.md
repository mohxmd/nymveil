# @nymveil/core

Framework-independent domain rules for Nymveil: record types and statuses,
input normalization, identity lifecycle checks, inbound routing decisions, and
the cleanup policy.

## Dependency boundary

Core has no runtime dependencies and must stay that way. Do not import Hono,
Cloudflare, Drizzle, Turso, provider SDKs, or SvelteKit here. Database access,
HTTP, and transport-specific types (such as the inbound email shapes in
`apps/server/src/inbound/types.ts`) live in the packages that own them.

Time is passed in as `now` so rules stay deterministic in tests.

## Identity lifecycle

Identity transitions are intentionally one-way:

```text
active -> expired
active -> torched
expired -> torched
```

Expiration is checked with trusted server time and can be materialized by a use case
or scheduled job. Torching is permanent and the address must never be reused.
