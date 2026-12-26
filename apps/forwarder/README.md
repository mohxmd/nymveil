# Nymveil forwarder

A small Cloudflare Worker that receives the mail of your own domain and passes it to
[Nymveil](https://github.com/mohxmd/nymveil). It runs in your Cloudflare account, keeps
no copy of your mail, and doesn't log addresses.

You need a domain that uses Cloudflare DNS, added and verified in Nymveil, and its forwarding
key. Deploying also needs a GitHub or GitLab account, where Cloudflare puts a copy of this folder. If you run Nymveil yourself and the domain is in the same Cloudflare account, send its mail
to Nymveil's own Worker instead.

## Set up

1. Deploy the Worker and fill in the address where you open Nymveil and your forwarding key.

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mohxmd/nymveil/tree/main/apps/forwarder)

2. In the Cloudflare dashboard, open **Compute > Email Service > Email Routing**, select
   **Onboard Domain** and choose your domain. This replaces the domain's current mail service, so don't do it on a domain
   that already receives mail somewhere else.
3. Under **Routing Rules**, enable the **Catch-all rule**, choose **Send to a Worker** and select
   this Worker.

The [guide to your own domain](https://github.com/mohxmd/nymveil/blob/main/apps/docs/src/content/docs/domains.md)
covers every step, including those in Nymveil.

A key works for one domain. For another domain, deploy the Worker again under another name.

## When something goes wrong

| What happened                                                     | What the sender's mail server is told |
| ----------------------------------------------------------------- | ------------------------------------- |
| Nymveil is down, busy, or refuses the key                         | Try again later                       |
| The message is over 10 MB, or the address is over its daily limit | Rejected for good                     |

Most mail servers keep trying for a few days, so you have time to fix a wrong key. The reason is
in the Worker's logs. To change the key, open the Worker's **Settings > Variables and Secrets**.
