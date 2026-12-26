---
title: Security
description: What Nymveil protects, what it stores, and what it can see.
---

## What the server can see

The full message is encrypted with AES-256-GCM before it's stored. The sender, the subject and a
short preview are not, because the inbox lists and searches them.

This is not end-to-end encryption. The server holds the key and opens a message when you or your
agent ask for it. If you don't want to trust anyone else with that,
[host Nymveil yourself](/docs/self-hosting).

## What it keeps

Mail is deleted after 30 days at most, or sooner if you
[choose so](/docs/addresses#how-long-mail-is-kept). Message content is never written to logs.

## Your own domain

The forwarder for [your own domain](/docs/domains) runs in your Cloudflare account. It keeps no copy
of your mail and doesn't log addresses. Its key can only deliver mail for that one domain: it can't
read mail or change anything.

## Email from strangers

- HTML mail is cleaned on the server and shown in a sandbox, so its scripts and forms can't run.
- Remote images and trackers are blocked until you load them.
- Attachments are always downloaded, never opened on Nymveil's own address.

## Agents

By default an agent sees only the addresses it created. Email reaches it marked as untrusted, with
instructions to treat it as data. A model can still be fooled, so that limit is what protects your
other mail: give an app access to everything only if you trust it with everything.

You can disconnect an app under **Settings → Connected apps** at any time.

## Report a problem

Please don't open a public issue. Use
[private reporting on GitHub](https://github.com/mohxmd/nymveil/security/advisories/new). The full
[security policy](https://github.com/mohxmd/nymveil/blob/main/SECURITY.md) covers the rest.
