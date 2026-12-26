---
title: Your own domain
description: Receive mail on a domain you own.
---

You can start on a shared domain when your Nymveil server offers one. Your own domain has
two advantages: the addresses stay yours, and fewer sites reject them as throwaway mail.

## Before you start

You need:

- A domain that uses Cloudflare DNS, in your own Cloudflare account. You can buy it anywhere
  and [move its DNS to Cloudflare](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/).
- A GitHub or GitLab account. Cloudflare copies the forwarder there when you deploy it.

> [!WARNING]
> Use a domain that doesn't receive mail yet. Sending its mail to Nymveil replaces the mail
> service it uses today.

Add the domain itself, such as `example.com`. Cloudflare can't send all mail of a subdomain,
such as `mail.example.com`, to one place.

## Add it

1. Open **Settings → Domains** and add the domain.
2. Publish the TXT record it shows, named `_nymveil-challenge.<domain>`, in Cloudflare under
   **DNS**.
3. Press **Verify**. DNS changes can take a few minutes to appear.

The record proves that the domain is yours. It doesn't move any mail.

## Connect its mail

The forwarder is a small program that runs in your Cloudflare account. Cloudflare gives it each
email for your domain, and it passes the email on to Nymveil. It keeps no copy, and you can
[read its code](https://github.com/mohxmd/nymveil/tree/main/apps/forwarder).

1. Next to your domain, press **Create key**. The key is shown once, so keep the window open.
2. Press **Deploy to Cloudflare** in that window. Enter the address and the key it shows when
   Cloudflare asks for `NYMVEIL_URL` and `FORWARDING_KEY`.
3. In Cloudflare, open **Compute → Email Service → Email Routing**, select **Onboard Domain** and
   choose your domain.
4. Open its **Routing Rules** and enable the **Catch-all rule**. As the action, choose **Send to a
   Worker**, then the forwarder.
5. Send an email from another account to any name on the domain, then press **Check for mail** in
   Nymveil.

The domain now shows **Receiving mail**. [Create an address](/docs#make-an-address) on it to read
its mail: Nymveil drops mail to addresses you haven't created.

Each domain needs its own key and its own forwarder. Give the second forwarder another name when you
deploy it.

If you host Nymveil in the same Cloudflare account as the domain, skip the forwarder and follow
[step 3 of the self-hosting guide](/docs/self-hosting#3-route-email-to-nymveil).

## If your key leaks

Whoever has the key can put mail into your addresses on that domain. They can't read anything.

Press **Replace key** next to the domain. The old key stops working at once. Then open the forwarder
in Cloudflare and change `FORWARDING_KEY` under **Settings → Variables and Secrets**. Until you do,
Nymveil refuses the domain's mail, and the senders' mail servers are asked to try again later.

## Remove a domain

Press the bin next to the domain. This deletes all its addresses and their mail for good. Then turn off
the domain's catch-all rule in Cloudflare and delete the forwarder. Otherwise senders keep trying for
a while before they learn that their mail didn't arrive.

You can add the domain again later. It starts empty, so a name you torched before can be created
again.

## If no mail arrives

- **The domain shows "No mail yet".** Check that Email Routing is on, and that the catch-all rule is
  active and points to the forwarder.
- **The rule is right.** Open the forwarder's logs in Cloudflare. `HTTP 401` means the key is wrong.
  `HTTP 403` means the key belongs to another domain.
- **The domain receives mail, but one address doesn't.** Check that the address exists and hasn't
  [expired](/docs/addresses#expiry).
- **Only large emails are missing.** Mail over 10 MB is returned to the sender.
