---
title: API
description: Create addresses and read mail from your own code.
---

The API lives on the dashboard's address under `/api` and speaks JSON. To let an AI agent use
Nymveil, [connect it over MCP](/docs/connect-an-agent) instead.

## Authentication

Create a key under **Settings → API keys** and send it with each request:

```bash
curl https://app.example.com/api/identities \
  -H "Authorization: Bearer nv_..."
```

A key has one of two scopes:

| Scope           | Can use                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------- |
| `own` (default) | The addresses it creates, their mail, and the list of domains                            |
| `all`           | Everything in your account, except managing API keys, connected apps and forwarding keys |

The key is shown once. Revoke it on the same page if it leaks.

## Create an address

`GET /api/domains` lists the domains you can use. Pass the `id` of one:

```bash
curl -X POST https://app.example.com/api/identities \
  -H "Authorization: Bearer nv_..." \
  -H "Content-Type: application/json" \
  -d '{"domainId":"...","label":"Bookshop"}'
```

```json
{
  "identity": {
    "id": "...",
    "address": "k7x2m9p4qa@example.com",
    "label": "Bookshop",
    "status": "active",
    "expiresAt": "2026-12-25T10:00:00.000Z",
    "messageRetentionHours": 24
  }
}
```

Add `"name": "bookshop"` to choose the part before the `@`. If it's taken, you get a `conflict`
error.

The response has more fields than shown here. Keys get the same defaults as agents: the
address and its mail last 24 hours. Set `expiresAt` to a later date, or `null` to keep the
address, and `messageRetentionHours` to a number up to 720.

## Read mail

`GET /api/messages?identityId=...` lists messages, newest first. It takes `unread=true`,
`limit` up to 100, `cursor` for the next page, and `q` with the
[inbox's search filters](/docs/addresses#search).

`GET /api/messages/{messageId}` returns one message with its content:

```json
{
  "message": { "id": "...", "from": "hello@bookshop.example", "subject": "Your code" },
  "content": {
    "text": "Your code is 481920",
    "verification": { "code": "481920", "links": [] },
    "attachments": []
  }
}
```

Treat everything in a message as untrusted. Show `html` only in a sandboxed iframe that blocks
scripts and remote content.

## Endpoints

| Endpoint                                            | What it does                          |
| --------------------------------------------------- | ------------------------------------- |
| `GET /api/domains`                                  | List domains                          |
| `GET /api/identities`                               | List addresses                        |
| `POST /api/identities`                              | Create an address                     |
| `PATCH /api/identities/{id}`                        | Change its label, expiry or retention |
| `POST /api/identities/{id}/torch`                   | Torch it for good                     |
| `GET /api/messages`                                 | List and search messages              |
| `GET /api/messages/{messageId}`                     | Read a message                        |
| `PATCH /api/messages/{messageId}`                   | Mark it read or unread                |
| `DELETE /api/messages/{messageId}`                  | Delete it                             |
| `GET /api/messages/{messageId}/attachments/{index}` | Download an attachment                |
| `GET /api/destinations`                             | List destinations                     |
| `GET /api/notification-attempts`                    | See which notifications failed        |
| `GET /api/me/usage`                                 | See your usage and limits             |

If you host Nymveil, the API Worker also serves an interactive reference at `/docs` and its
OpenAPI schema at `/openapi.json`.

## Errors

Errors have a stable `code` and a `message` you can show people:

```json
{ "error": { "code": "quota_exceeded", "message": "..." } }
```

The codes are `unauthenticated`, `forbidden`, `bad_request`, `not_found`, `conflict`,
`quota_exceeded`, `rate_limited`, `service_unavailable` and `internal_error`. Wait and try
again after `rate_limited` and `service_unavailable`.
