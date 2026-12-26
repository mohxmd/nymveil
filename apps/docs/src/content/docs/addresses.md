---
title: Addresses
description: How long an address lasts, how long its mail is kept, and how to turn it off.
---

An address is called an **identity** in the dashboard and the API. Its name is random, so
nobody can guess your other addresses from it. The label is only for you; senders never
see it.

## Expiry

An address you create lasts until you turn it off, unless you pick an expiry of 1 hour,
1 day, 7 days or 30 days. An address an agent creates lasts 24 hours by default.

When an address expires, new mail to it is dropped and the sender isn't told. Mail that already arrived stays until its
own time is up. You can bring an expired address back for 30 days by giving it a new
expiry. After that it's deleted.

## Torching

Torch an address when it leaks or gets spam. It stops receiving mail at once.

> [!WARNING]
> Torching is permanent: nobody can use that address again, including you.

|                     | Expired     | Torched |
| ------------------- | ----------- | ------- |
| Receives mail       | No          | No      |
| Can be brought back | For 30 days | Never   |

## How long mail is kept

Each address keeps its mail for up to 30 days, then deletes it. Open the address and
change **Keep mail for** to choose 1 hour, 1 day, 7 days or 30 days. Agents' addresses
keep mail for 24 hours by default. You can also delete a message yourself at any time.

## Search

Type words from the sender, the subject, or the first lines. Message bodies are encrypted,
so they aren't searched. Filters narrow it down:

| Filter                                  | Finds                         |
| --------------------------------------- | ----------------------------- |
| `from:shop`                             | Mail from a sender            |
| `to:k7x2`                               | Mail to one of your addresses |
| `subject:"your order"`                  | A phrase in the subject       |
| `is:unread`, `is:read`                  | Unread or read mail           |
| `has:attachment`                        | Mail with files               |
| `after:2026-12-01`, `before:2026-12-24` | A range of dates, in UTC      |

## Images

Remote images are blocked, because they tell the sender that you opened the message. When
you load them, Nymveil's server downloads them for you: the sender learns that the message
was opened, but not your IP address.
