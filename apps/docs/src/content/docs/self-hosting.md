---
title: Self-hosting
description: Run Nymveil in your own Cloudflare account.
---

Nymveil deploys to your own Cloudflare account with the Alchemy stack in
`packages/infra/alchemy.run.ts`. One deploy creates the API Worker, the
dashboard, and their bindings.

## Requirements

- A Cloudflare account on the Workers Paid plan. Hashing a password takes more
  CPU time than the Free plan allows per request, so sign-in fails there
- A `workers.dev` subdomain and R2, both turned on in the Cloudflare dashboard
- A domain on Cloudflare DNS, to receive mail
- [Bun](https://bun.sh/) and this repository, with `bun install` done

## 1. Configure

Values are declared in the `.env.schema` files and validated by
[varlock](https://varlock.dev) before anything deploys. Put production values
in the gitignored `apps/server/.env.production.local` (or a varlock secrets
plugin). Values in `.env.local` also apply unless this file overrides them.

| Variable                     | Description                                           |
| ---------------------------- | ----------------------------------------------------- |
| `BETTER_AUTH_SECRET`         | Auth signing secret, at least 32 characters           |
| `SETUP_CODE`                 | Proves you are the one who deployed; see step 3       |
| `WEB_DOMAIN`                 | Optional hostname for the dashboard; see step 2       |
| `CORS_ORIGIN`                | Only without `WEB_DOMAIN`; see step 2                 |
| `DESTINATION_ENCRYPTION_KEY` | Base64 32-byte key that encrypts provider credentials |
| `MESSAGE_ENCRYPTION_KEY`     | Base64 32-byte key that encrypts stored inbox mail    |
| `CLOUDFLARE_API_TOKEN`       | Cloudflare token for Alchemy (or `alchemy login`)     |
| `CLOUDFLARE_ACCOUNT_ID`      | Cloudflare account to deploy to                       |

`apps/server/.env.schema` shows how to generate each secret.
The dashboard's `PUBLIC_SERVER_URL` is derived from the deployed Worker, so do
not set it by hand.

> [!WARNING]
> Store both encryption keys somewhere safe. Losing `DESTINATION_ENCRYPTION_KEY`
> makes every saved Discord and Telegram credential unreadable; losing
> `MESSAGE_ENCRYPTION_KEY` makes every stored message unreadable.

Changing `BETTER_AUTH_SECRET` signs everyone out. It also encrypts the key that signs
connected apps' tokens, so delete the rows of the `jwks` table when you change it;
otherwise no app can connect.

## 2. Deploy

```bash
bun install --frozen-lockfile
bun run check && bun run test && bun run build

cd packages/infra
export APP_ENV=production
bunx alchemy login                # once, unless you set an API token
bunx alchemy deploy --stage prod
```

> [!WARNING]
> Always pass the same `--stage`. Without it, Alchemy deploys a separate copy named after
> your system user.

The first deploy also offers to create Alchemy's state store, which records what it
deployed; accept it.

Set `WEB_DOMAIN` to the dashboard's hostname, such as `mail.example.com`. Its domain
must be on Cloudflare DNS in the same account; the deploy adds the DNS record and
certificate.

Without `WEB_DOMAIN`, the dashboard gets a `workers.dev` address that you learn from the
first deploy. Start with `CORS_ORIGIN=https://placeholder.example`, then set it to the
`web` URL from the output, without a trailing slash, and deploy again. Sign-in fails
until you do.

When you change the address, update the callback URLs of your OAuth apps. People sign in
again, and connected apps must be connected again.

The deploy creates:

- `DB`: the D1 database, with every pending migration applied
- `MESSAGES`: the R2 bucket for encrypted inbox mail
- `server`: the API Worker with the `email` and `scheduled` handlers and five
  rate limiters (API, auth, identity creation, test notifications, remote images)
- `web`: the SvelteKit dashboard, which reaches the API over a service binding
  so rate limits see each visitor's real IP

Record the API and dashboard URLs from the output.

### Optional: sign in with GitHub or Discord

Create an OAuth app with the provider, using this callback URL:

- [GitHub](https://github.com/settings/developers): `<CORS_ORIGIN>/api/auth/callback/github`
- [Discord](https://discord.com/developers/applications): `<CORS_ORIGIN>/api/auth/callback/discord`

Set its `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (or `DISCORD_…`) and deploy
again. The button appears once both are set.

### Optional: stop bots from signing up

This matters only when you let other people sign up. To keep bots out, use Cloudflare Turnstile,
which most people never notice:

1. In Cloudflare, open **Turnstile**, add a widget in **Managed** mode, and enter the
   dashboard's hostname.
2. Set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` to its keys and deploy again.

When the dashboard's address changes, add the new hostname to the widget first. Otherwise
nobody can sign up with a password. Signing up with GitHub or Discord isn't checked.

### Optional: limit how much mail an account receives and keeps

If other people use your Nymveil, set `MAX_INBOUND_PER_DAY`, for example to `200`, and deploy
again. Mail over the limit bounces until midnight UTC, and the inbox tells the account's owner.
The limit also applies to you.

Set `MAX_STORAGE_MB`, for example to `500`, to limit how much mail an account keeps. Mail that doesn't
fit bounces, and the inbox warns the owner when 90% is used. Without it, one account that gets 200
large emails a day can reach about 60 GB.

### Optional: block accounts

If other people use your Nymveil, open **Settings → Accounts**. It lists every account, and you can
search it for the owner of an address. Only the operator sees this page.

Blocking an account signs it out, stops its API keys and apps, and drops new mail to its
addresses. The mail it already has is kept until it expires. You can unblock it at any time, but mail
dropped in the meantime is gone. While sign-up is open, someone who is blocked can sign up again with
another email.

### Optional: reply from your addresses

Only you, the operator, can reply for now. Your agents and API keys can't.

1. In Cloudflare, open **Email Service → Email Sending**, onboard the domain your addresses are on,
   and wait until it is active. The domain must be in the account that runs Nymveil.
2. Set `SENDING_DOMAINS` to the domain (comma-separate several) and deploy again.

A **Reply** button appears under messages to addresses on those domains. The reply comes from the
address, never from your own email, and a copy is kept under **Sent** as long as that address keeps
its mail. Replies are plain text, without attachments. If a reply is marked **Not confirmed**, the
connection broke while sending; Nymveil never sends it again on its own.

To turn off all replying, empty `SENDING_DOMAINS` and deploy.

#### See bounces and spam complaints

Cloudflare reports these to a queue that the deploy creates. Connect each sending domain to it once:

1. In Cloudflare, open **Queues** and select the queue named `deliveryReportsQueue` in the deploy's
   output.
2. Open **Subscriptions → Subscribe to events**, choose **Email Sending** and your domain, and
   select the **bounced**, **failed** and **complained** events.

An email that bounced is then marked under **Sent**. An account that gets two spam complaints, or more
than 2% bounces after 50 emails, can't send until you press **Resume sending** under
**Settings → Accounts**.

#### Limits, and letting other people reply

| Variable                      | Sets                                                           | Default |
| ----------------------------- | -------------------------------------------------------------- | ------- |
| `MAX_OUTBOUND_PER_DAY`        | Emails an account can send per UTC day                         | `50`    |
| `SHARED_MAX_OUTBOUND_PER_DAY` | How many of those can come from shared domains it doesn't own  | `10`    |
| `EVERYONE_CAN_SEND`           | `true` lets everyone with a verified email reply, not only you | `false` |

> [!WARNING]
> Turn on `EVERYONE_CAN_SEND` only after bounces and complaints reach the queue. One careless sender
> can get all your mail blocked.

### Optional: password reset and email verification

Both send email, so they stay off until you set a sending address:

1. In Cloudflare, open **Email Service → Email Sending**, onboard your domain, and
   wait until it is active.
2. Set `EMAIL_FROM` to an address on it, such as `noreply@example.com`, and deploy
   again.

To send through another provider, add it to
[`@nymveil/email`](https://github.com/mohxmd/nymveil/blob/main/packages/email/README.md) and use it in `apps/server/src/index.ts`.

## 3. Create your account

Open the dashboard and create your account with the `SETUP_CODE` you set. It becomes the
**operator**: it can reply from your addresses and manage other accounts. Sign-up then closes, so
nobody else can use your Nymveil.

If you already had an account before Nymveil asked for a code, enter the code once under
**Settings → Profile**.

### Optional: let other people sign up

Set `OPEN_SIGNUP` to `true` and deploy again. Anyone who can open the dashboard can then create an
account, so also read about stopping bots, limiting mail and blocking accounts above.

With open sign-up, the first account is an ordinary one. Enter the code under **Settings → Profile** to
become the operator.

## 4. Route email to Nymveil

> [!WARNING]
> Use a domain that doesn't receive mail yet. All its mail will go to Nymveil, except to addresses
> that have an Email Routing rule of their own.

In the dashboard, open **Settings → Domains**, add your domain, and press **Connect with
Cloudflare**. Nymveil verifies the domain, turns on Email Routing, and points the catch-all rule at
itself.

It asks for a Cloudflare API token with two permissions, **Zone Settings: Edit** and **Email Routing
Rules: Edit**. Give the token access to that one domain only. Nymveil uses it once and doesn't store
it, so delete it afterwards. **Zone Settings** also covers settings that have nothing to do with email.

Then create an identity, add a destination, and send it a test message.

### By hand

1. In the dashboard, publish the TXT record shown for your domain
   (`_nymveil-challenge.<domain>`), and press **Verify**.
2. In Cloudflare, enable Email Routing for the domain and accept the DNS
   records it adds.
3. Create a routing rule (or catch-all) that sends mail to the `server` Worker.

Both ways work for domains in the Cloudflare account that runs Nymveil. For a domain in another account,
such as a friend's, its owner [connects it with the forwarder](/docs/domains#connect-its-mail).

## 5. Optional: offer a shared domain

A shared domain lets every account on your instance create identities without
setting up DNS. Use a domain of its own, not your main one: shared mail domains
end up on disposable-email blocklists sooner or later.

1. Add and verify the domain in your own account, as in step 4, and route its
   mail to the Worker.
2. Set `SHARED_MAIL_DOMAINS` to its hostname (comma-separate several) and
   redeploy.
3. Optionally set limits for everyone but you. Empty means unlimited:

   | Variable                     | Limits                                             |
   | ---------------------------- | -------------------------------------------------- |
   | `SHARED_MAX_IDENTITIES`      | Active identities per account                      |
   | `SHARED_MAX_CHOSEN_NAMES`    | Names each account can choose; the rest are random |
   | `SHARED_MAX_INBOUND_PER_DAY` | Mail per account per UTC day; the rest bounces     |
   | `SHARED_MAX_RETENTION_HOURS` | How long mail is kept                              |

   Official names such as `support` and `billing` are kept for you, the domain's owner.

4. Before the catch-all, add Email Routing rules that forward `postmaster@` and
   `abuse@` to an inbox you read. Mail providers expect those addresses to reach
   the operator.

## Check the deployment

- Sign in to the dashboard and confirm the session persists.
- `GET /` on the API returns `OK`.
- A test message to an active identity arrives; one to an unknown or torched
  identity is discarded.
- Logs contain no message content, credentials, or tokens.

## Troubleshooting

| Symptom                   | Check                                                                      |
| ------------------------- | -------------------------------------------------------------------------- |
| Database errors           | The deploy output for a failed migration                                   |
| Sign-in does not persist  | `CORS_ORIGIN` matches the dashboard origin exactly; HTTPS in production    |
| API returns `503`         | The rate-limit bindings were provisioned; limiters fail closed             |
| Mail does not arrive      | Email Routing DNS, the routing rule targets the Worker, identity is active |
| Discord or Telegram fails | The destination's credentials and the recorded error code in the dashboard |
| Migration fails           | Run `drizzle-kit check`; never edit an applied migration                   |

## Upgrading and rolling back

To upgrade, pull the new version and deploy; new migrations apply first. To
roll back, deploy the last known-good commit. Never reverse an applied
migration; migrations stay compatible with the previous release, and fixes go
forward. If a secret may have leaked, rotate it before restoring traffic.

`bunx alchemy destroy --stage <name>` deletes that whole stage. Use it only on development or
preview environments.
