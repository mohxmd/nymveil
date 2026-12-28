# Roadmap

Nymveil is an email identity platform for humans and AI agents. Phase 1 makes
receiving email excellent; phase 2 adds sending. Each phase ships as both a
self-hosted release and the hosted service on Cloudflare.

✅ built · 🔨 in progress or next · ⬜ planned

## Phase 1: Receive

### Identities

- ✅ Accounts and sessions (Better Auth), with optional GitHub and Discord sign-in
- ✅ Password reset and email verification, when a sending address is configured
- ✅ Custom domains with TXT verification
- ✅ Domains in other Cloudflare accounts, through a small forwarder with a key per domain
- ✅ Identities with labels, a random or chosen name, expiry, and permanent torch
- ✅ Scheduled expiry and retention cleanup
- ✅ Rate limits on auth and identity creation
- ✅ Optional daily limit on the mail each account receives
- ✅ Shared mail domains, so new users and agents get an identity without DNS
  setup, with per-account quotas (identities, daily mail, retention)
- ✅ Agent-owned identities: 24 hours by default, marked with the agent's name, and
  easy to keep or bring back

### Receiving

- ✅ Cloudflare inbound processing with strict parsing limits
- ✅ Telegram and Discord notifications with encrypted credentials and
  escaped sender text
- ✅ Idempotent notification attempts with isolated failures
- ✅ Notification attempts named `notification`, freeing "delivery" for the
  inbox and outbound work
- ✅ Message storage: metadata in the database, the raw message encrypted in
  R2, kept 30 days; every identity routes to a system-managed inbox by default
- ✅ Messages API: list, read, mark read, delete
- ✅ Search with filters (`from:`, `is:unread`, `has:attachment`, dates) in the
  dashboard, API and MCP
- ✅ HTML sanitized on the server: scripts, forms, and event handlers removed;
  remote images and trackers blocked by default; inline images kept
- ✅ Unified inbox in the dashboard, rendering HTML in a sandboxed iframe with
  a strict CSP
- ✅ Attachment download over the API and MCP
- ✅ "Load images" per message, downloaded by the server so the sender never
  sees the reader's IP address
- ✅ Per-identity retention (1 hour to 30 days; 24 hours by default for
  identities created by an agent)
- ✅ Verification code and link extraction, returned with each message
- ✅ Verification codes in Telegram and Discord notifications, opt-in per
  destination
- ✅ Signed webhook destination ([Standard Webhooks](../apps/docs/src/content/docs/webhooks.md))

### Agents (MCP)

- ✅ API keys scoped per agent: an `own` key sees only the identities it
  created and their mail; revocable, optional expiry, last-used tracking
- ✅ MCP server on the same Worker (`/mcp`), calling the same services as the
  HTTP API ([guide](../apps/docs/src/content/docs/connect-an-agent.md))
- ✅ Tools: `list_domains`, `create_identity`, `list_identities`,
  `torch_identity`, `list_messages`, `get_message`, `wait_for_message`,
  `get_verification_code`
- ✅ OAuth sign-in for MCP clients, so no key has to be pasted: own addresses
  only by default, with a list of connected apps to disconnect

### Project

- ✅ Typed API with an OpenAPI spec
- ✅ Cloudflare D1 database, so self-hosting needs only a Cloudflare account
- ✅ The first account runs the copy, and sign-up closes after it unless opened
- ✅ Connect a domain in Nymveil's own Cloudflare account from the dashboard, with a token used once
- ⬜ The same for domains in other accounts: install the forwarder from the dashboard
- ⬜ One-click deploy to Cloudflare
- ✅ Optional storage limit per account

## Phase 1.5

- ⬜ Sender allow and block rules per identity
- ⬜ Catch-all addresses that create identities on first use
- ⬜ TypeScript SDK and CLI generated from the OpenAPI spec
- ⬜ Terminal app (TUI) for the inbox, addresses, and codes, built on the CLI

## Phase 2: Send

Sending is where abuse happens, so the [plan](./sending.md) sets the limits before the features.

- ✅ Block an account
- 🔨 Reply from an identity in the dashboard, without showing your real address: works for the
  operator, waiting for Cloudflare to confirm that everyone may
- ✅ Limits on sending, and handling of bounces and spam complaints
- ⬜ Reply from domains in other Cloudflare accounts, through the forwarder
- ⬜ Write a new email from your own domain
- ⬜ Drafts by agents over MCP and the API, sent once a person approves

## Later

- AI features in the dashboard
- Teams and shared domains
- More notification providers (Slack, email forwarding)
- Hosted plans and billing
