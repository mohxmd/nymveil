---
title: Notifications
description: Get new mail in Telegram or Discord.
---

A destination is a place Nymveil tells about new mail. Every address already has the inbox.
You can add Telegram, Discord, or [a webhook](/docs/webhooks), and choose which addresses use
it.

Notifications contain the sender, the subject and the address. The message itself is never
sent.

## Telegram

1. In Telegram, message [@BotFather](https://t.me/BotFather), create a bot, and copy its
   token.
2. Send your new bot a message. Bots can't start a conversation.
3. In Nymveil, open **Destinations → Add destination** and choose **Telegram**.
4. Paste the token and the chat ID: a number for a person or group, or `@name` for a
   public channel. For a channel, add the bot as an administrator.

## Discord

1. In Discord, open the channel's settings, then **Integrations → Webhooks**.
2. Create a webhook and copy its URL.
3. In Nymveil, open **Destinations → Add destination**, choose **Discord**, and paste the
   URL.

## Turn it on for an address

Open the address under **Identities** and choose the destination under **Where its mail
goes**. Use the destination's **Test** button to check that it works.

## Verification codes

Turn on **Include verification codes** to see codes in the notification. It's off by default,
because the code then passes through Telegram or Discord.

## When one fails

Failed notifications are retried twice, then listed under **Activity** with the reason. A failed
notification never affects the message in your inbox.
