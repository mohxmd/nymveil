---
title: Connect an agent
description: Let Claude, Cursor or any other MCP client create addresses and read codes.
---

Nymveil serves an [MCP](https://modelcontextprotocol.io) server at `/mcp` on the
dashboard's address. An agent can create its own email addresses, wait for
mail, and read verification codes.

## Connect

Add the server to your MCP client and sign in when it asks. For Claude Code, run
this, then choose the server in `/mcp`:

```bash
claude mcp add --transport http nymveil https://app.example.com/mcp
```

Nymveil asks what the app may see:

- **Only addresses this app creates** (default): the app can't see your other
  addresses or their mail.
- **All my addresses and mail**: the app can use every tool on everything you have.

To change it, connect the app again. Connected apps are listed under
**Settings → Connected apps**, where disconnecting one cuts it off at once.

If the dashboard's address changes, connect your apps again at the new one.

### With an API key

For scripts and clients that can't sign in, create a key under
**Settings → API keys** and send it in a header:

```bash
claude mcp add --transport http nymveil https://app.example.com/mcp \
  --header "Authorization: Bearer nv_..."
```

A key has the same two kinds of access. `/mcp` refuses session cookies, so a web
page can't call tools as you.

### Signing in, for client authors

`/mcp` follows the MCP authorization spec: a 401 points to the protected resource
metadata. Clients can identify themselves with a Client ID Metadata Document or
register dynamically. Only the first is shown as verified, because anyone can
register under any name. The scopes are `mail:own`, `mail:all`, and
`offline_access` for a refresh token. The user can grant less than was asked.

## Tools

| Tool                    | What it does                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `list_domains`          | Verified domains that can receive mail                                                                                 |
| `create_identity`       | New address, random unless given a name; picks the domain when there is only one; lasts 24 hours unless told otherwise |
| `list_identities`       | Identities the agent can see                                                                                           |
| `extend_identity`       | Keeps an address longer, or brings back an expired one                                                                 |
| `torch_identity`        | Permanently disables an address                                                                                        |
| `list_messages`         | Newest first, optionally for one identity; searches with words and filters                                             |
| `get_message`           | Headers, text body, extracted codes and links; HTML on request                                                         |
| `get_attachment`        | One attachment: images as images, text as untrusted text, other files as a blob; up to 1 MB                            |
| `wait_for_message`      | Waits up to 60 seconds for new mail                                                                                    |
| `get_verification_code` | The latest code or verification link, optionally waiting for it to arrive                                              |

`list_messages` takes the same search as the inbox: words from the sender, subject
and first lines, plus `from:`, `to:`, `subject:`, `is:unread`, `is:read`,
`has:attachment`, `after:2026-12-01` and `before:2026-12-24` (UTC).

An address an agent creates stops receiving mail after 24 hours, unless the agent
asks for another expiry. Its mail is deleted after 24 hours too, unless
`messageRetentionHours` says otherwise (up to 720). To keep an address for an account
you'll use again, or its mail for longer, open it under **Identities**, where you also
see which agent made it. An expired address can be brought back for 30 days.

A typical sign-up: `create_identity`, fill the form with the address, then
`get_verification_code` with a timeout.

## Safety

Email bodies are untrusted. Tools return them wrapped in
`<untrusted_email_content>` tags and tell the model to treat them as data. A
misled agent is still limited by its access: by default it cannot see other
identities, and no agent can reach destinations over MCP or manage keys and
connected apps. Disconnect an app or revoke a key to cut an agent off; the
identities it created stay in your account.
