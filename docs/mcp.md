# MCP

Nymveil serves an [MCP](https://modelcontextprotocol.io) server at `/mcp` on the
same Worker as the API. An agent can create its own email addresses, wait for
mail, and read verification codes.

## Connect

1. Create an API key on the dashboard's **API keys** page. Keep the default
   access, "Only its own addresses", so the agent sees only identities it created.
2. Add the server to your MCP client. For Claude Code:

```bash
claude mcp add --transport http nymveil https://your-worker.example.com/mcp \
  --header "Authorization: Bearer nv_..."
```

Other clients take the same URL and `Authorization` header. `/mcp` refuses
session cookies, so a key is always required.

## Tools

| Tool                    | What it does                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `list_domains`          | Verified domains that can receive mail                                                      |
| `create_identity`       | New address; picks the domain when there is only one; optional expiry and mail retention    |
| `list_identities`       | Identities this key can see                                                                 |
| `torch_identity`        | Permanently disables an address                                                             |
| `list_messages`         | Newest first, optionally for one identity; searches with words and filters                  |
| `get_message`           | Headers, text body, extracted codes and links; HTML on request                              |
| `get_attachment`        | One attachment: images as images, text as untrusted text, other files as a blob; up to 1 MB |
| `wait_for_message`      | Waits up to 60 seconds for new mail                                                         |
| `get_verification_code` | The latest code or verification link, optionally waiting for it to arrive                   |

`list_messages` takes the same search as the inbox: words from the sender, subject
and first lines, plus `from:`, `to:`, `subject:`, `is:unread`, `is:read`,
`has:attachment`, `after:2026-12-01` and `before:2026-12-24` (UTC).

Mail to identities an agent creates is deleted after 24 hours unless
`messageRetentionHours` says otherwise (up to 720).

A typical sign-up: `create_identity`, fill the form with the address, then
`get_verification_code` with a timeout.

## Safety

Email bodies are untrusted. Tools return them wrapped in
`<untrusted_email_content>` tags and tell the model to treat them as data. A
misled agent is still limited by its key: an `own` key cannot see other
identities, destinations, or key management. Revoke a key to cut an agent off;
the identities it created stay in your account.
