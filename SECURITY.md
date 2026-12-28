# Security Policy

Nymveil handles email addresses, untrusted inbound email, and provider
credentials. We take reports seriously and appreciate responsible disclosure.

## Reporting a vulnerability

Please **do not open a public issue**. Report privately through GitHub's
[private vulnerability reporting](https://github.com/mohxmd/nymveil/security/advisories/new).

Include what you found, how to reproduce it, and the impact you expect. We aim
to acknowledge reports within a few days and will keep you updated until a fix
ships. Please give us reasonable time to fix the issue before disclosing it.

## Supported versions

Nymveil has no stable release yet. Fixes land on `main`.

## Security model

These rules apply across the codebase. Changes that weaken one of them need an
explicit discussion in the pull request.

### Untrusted email

- Inbound email is attacker-controlled. Size, header, and MIME nesting limits
  apply before parsing.
- Unknown, expired, and torched identities are discarded before the message
  is read.
- Sender-controlled text is escaped for each destination's format (plain text
  on Telegram, escaped markdown on Discord and Slack).
- Notifications carry metadata only: sender, subject, and the identity. A
  message's one-time code is added only for destinations that opt in, because
  it then passes through that provider.
- HTML email is never executed. The API sanitizes it before returning it:
  scripts, frames, forms, event handlers, and unsafe URLs are removed, and
  remote images and stylesheet URLs (including tracking pixels) are blocked.
  Clients must still render it in a sandboxed iframe with a CSP that blocks
  scripts and remote loads; neither layer is trusted alone.
- Remote images load only when the reader asks, per message. The server
  downloads them from public addresses only, checked on every redirect, within
  count, size, and time limits, and embeds them as `data:` URLs. The sender
  learns that the message was opened, but not the reader's IP address.
- The dashboard's content security policy allows only its own scripts and
  connections, plus Cloudflare Turnstile's script and frame, and no site may show
  it in a frame.
- Decrypted messages are served with `Cache-Control: private, no-store`.
- Attachments are always downloaded as `application/octet-stream` with
  `Content-Disposition: attachment`, `nosniff`, and a sandbox CSP, so a
  sender's HTML or SVG file can never run on the Nymveil origin. Filenames are
  stripped of control characters, quotes, and path separators.
- Email content given to AI agents is data, never instructions; agent access is
  scoped so a misled agent cannot reach other identities.

### Ownership and access

- Every API operation checks ownership server-side. The web dashboard is not an
  authorization boundary.
- API keys are stored only as SHA-256 hashes and shown once. A key scoped to
  `own` reaches only the identities it created and their mail; no key can
  manage API keys or connected apps. A request that presents a key never falls
  back to the session cookie.
- `/mcp` accepts only API keys and connected apps' OAuth tokens, never the session
  cookie, so no web page can call tools as a signed-in user. MCP calls go through the same services,
  ownership checks, and rate limits as the HTTP API.
- An app connects over OAuth only after the user allows it on a page that no site can
  frame, every time it asks. By default it reaches only the identities it created. The
  page says whether a domain vouches for the app: anyone can register one under any
  name. Its metadata file is downloaded from public addresses only, without redirects.
- A connected app's token works only on `/mcp`, for one hour. Each request also checks
  that the user still allows the app, so disconnecting it takes effect at once.
  Refresh tokens are stored hashed and replaced on every use. Changing the password
  doesn't disconnect apps or revoke API keys.
- The dashboard refuses forms sent by other sites. Requests without both an `Origin`
  and cookies pass, because apps call the OAuth endpoints that way.
- Signing in with GitHub or Discord joins an existing account only when both
  sides verified the same email. Provider access tokens are never stored.
- When Turnstile is configured, creating an account with a password needs a token
  that the API checks with Cloudflare. If the check can't be made, sign-up is refused.
- A password reset link works once, for one hour, and signs out every device. Its
  token sits after the `#`, so it never reaches a request log. The response never says whether the address has an account.
- A verification link works only while its account is signed in. Otherwise its owner
  could, with one click, verify an account a stranger opened with their address.
- One person gets at most five password reset and five verification emails a day,
  whoever asks, so nobody can flood an inbox through Nymveil.
- Not-found and forbidden responses look the same, so identities cannot be
  enumerated. Choosing a name does tell whether it is taken; the creation rate
  limit slows down guessing.
- Torched addresses are permanently invalid and never reused, unless the domain's
  owner deletes the whole domain. That erases its identities and their mail, and is
  refused while other accounts have identities on it.
- A name chosen on a shared domain is never given to another account, even after
  the identity or its account is deleted. Only a hash of the address is kept.
- Shared domains are limited per account (active identities, daily inbound
  mail, retention). Listing a shared domain never reveals its owner.
- Unless `OPEN_SIGNUP` is on, only the first account can be created, and only with `SETUP_CODE`, so
  a stranger who opens a new Nymveil first can't take it over. Later sign-ups get one answer, whether
  or not the address has an account. This covers GitHub and Discord too.
- At most one account is the operator, which the database enforces. It is the first account, or one
  that enters `SETUP_CODE` while there is no operator. No other request can set it.
- Only the operator can list accounts and block them. For everyone else those endpoints don't exist, and no API key or app
  reaches them. A blocked account's sessions end, its API keys and apps are refused on every
  request, no way of signing in works, and new mail to it is dropped.
- Only the operator can send mail, unless `EVERYONE_CAN_SEND` lets everyone with a verified email,
  only as a reply, and only from an active identity on a domain in
  `SENDING_DOMAINS`. API keys and connected apps can't: an email could trick an agent into sending
  one. The server sets the sender, recipient and subject, so a client can't choose them, and shows
  the recipient before sending, because the sender of the original picks it with `Reply-To`.
- A reply never contains the user's account email, name, or the identity's label. It is stored like
  received mail and is sent at most once.
- Sending is limited per account and day, and pauses after two spam complaints or when over 2% of
  at least 50 emails bounce in 30 days. Only the operator can resume it. Reports are stored apart from the
  messages, so deleting a sent email doesn't erase them.
- The operator can limit the mail each account receives a day and keeps in total. Mail over a
  limit bounces; mail to an address that doesn't exist is dropped silently, so
  senders cannot probe which addresses exist.
- A Cloudflare token for connecting a domain is used during that one request and never stored, logged
  or repeated in an error. It goes only to Cloudflare's API. The domain counts as verified only when
  it is active in the account that runs Nymveil and the token could change its mail. API keys and
  connected apps can't use this. An existing catch-all rule is replaced only after the user agrees.
- A forwarding key delivers mail for one verified domain and can do nothing else.
  Only a hash is stored, only a signed-in owner can create one, and the response
  is the same whether or not the recipient exists. A replaced key stops working at
  once. Whoever holds a key can forge mail for its domain, so nothing may trust the
  sender of a message.
- The forwarder runs in the domain owner's Cloudflare account. It keeps no mail, logs
  no addresses, sends its key only to the configured address (it follows no redirects),
  and fails temporarily unless Nymveil confirms the message.
- Webhook destinations must use a public HTTPS URL, checked when created and
  again on every send. Each delivery is signed with a per-destination secret
  that is generated server-side, shown once, stored encrypted, and rotatable.
- Rate limits protect authentication, app registration, identity creation, test
  notifications, and remote images, and fail closed if the limiter is unavailable.

### Secrets and data

- Provider credentials are encrypted with AES-256-GCM before storage and are
  never returned by the API.
- Inbox messages are stored only for identities that route to the inbox. The
  raw email is encrypted with AES-256-GCM, using its own key, before it is
  written to R2; the database keeps metadata and a short preview.
- Logs never contain message bodies, raw MIME, credentials, tokens, or
  decrypted configuration. Cloudflare's invocation logs stay off, because they
  record IP addresses and the address each email was sent to.
- Data is kept only as long as needed: messages are deleted when their
  identity's retention runs out (24 hours by default for identities created by
  an agent, 30 days otherwise), and expired identities and completed
  notification records after 30 days, by the scheduled cleanup. Torched identities are kept as tombstones so their addresses stay
  retired.
- Deleting an account needs the password or, for accounts without one, a sign-in
  within the last 10 minutes. It erases the user's stored mail,
  identities, domains, credentials, API keys, and connections to apps, tombstones
  included. It is
  refused while other accounts have identities on a domain the user owns.

When convenience conflicts with privacy, Nymveil keeps less data, exposes less
information, and fails closed.
