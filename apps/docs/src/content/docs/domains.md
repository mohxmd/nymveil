---
title: Your own domain
description: Receive mail on a domain you own.
---

You can start on a shared domain when your Nymveil server offers one. Your own domain has
two advantages: the addresses stay yours, and fewer sites reject them as throwaway mail.

Use a domain or subdomain that doesn't receive mail yet. Routing mail to Nymveil replaces
what handles it today.

## Add it

1. Open **Settings → Domains** and add the domain.
2. Publish the TXT record it shows, named `_nymveil-challenge.<domain>`, at your DNS
   provider.
3. Verify the domain. DNS changes can take a few minutes to appear.

The record proves that the domain is yours. It doesn't route any mail.

## Route its mail

Nymveil receives mail through Cloudflare Email Routing, in the Cloudflare account that runs
the server. If you host Nymveil yourself, follow
[step 3 of the self-hosting guide](/docs/self-hosting#3-route-email-to-nymveil).

Then [create an address](/docs#make-an-address) on the domain and send it a test message.
