---
title: Webhooks
description: Send a signed request to your own app each time mail arrives.
---

A webhook destination sends a signed `POST` to your HTTPS endpoint each time an
identity attached to it receives mail. It follows the
[Standard Webhooks](https://www.standardwebhooks.com) spec, so any of its
libraries can verify the requests.

## Create one

In the dashboard, open **Destinations → Add destination** and choose **Webhook**. You get
a signing secret (`whsec_...`) that is shown only once. Then open an address under
**Identities** and turn the destination on under **Where its mail goes**.

With the API, use a key that has access to everything:

```bash
curl -X POST https://app.example.com/api/destinations \
  -H "Authorization: Bearer nv_..." \
  -H "Content-Type: application/json" \
  -d '{"provider":"webhook","label":"My app","config":{"url":"https://example.com/hooks/nymveil"}}'
```

The response includes `signingSecret`. Attach the destination to an address with
`PUT /api/identities/{identityId}/destinations/{destinationId}`.

If the secret leaks, get a new one from the destination's menu, or with
`POST /api/destinations/{destinationId}/signing-secret`. The old secret stops working
immediately.

## Payload

```json
{
  "type": "message.received",
  "timestamp": "2026-12-22T10:00:00.000Z",
  "data": {
    "identity": { "id": "...", "address": "k2x9m4q7pa@example.com", "label": "Shop" },
    "message": {
      "from": "orders@shop.test",
      "subject": "Your order",
      "receivedAt": "2026-12-22T10:00:00.000Z"
    },
    "verificationCode": null
  }
}
```

The message body is never sent. `verificationCode` stays `null` unless the
destination has `includeVerificationCode` turned on. `from` and `subject` come
from the sender: treat them as untrusted text.

The dashboard's **Test** button sends `{ "type": "destination.test", ... }` with
an empty `data`. It is signed the same way; check `type` and ignore it.

## Verify

Each request carries `webhook-id`, `webhook-timestamp`, and `webhook-signature`.
Verify against the raw body before parsing it:

```ts
import { verifyWebhook } from "@nymveil/notifications";

const body = await request.text();
if (!(await verifyWebhook(secret, request.headers, body))) {
  return new Response("invalid signature", { status: 401 });
}
```

`verifyWebhook` rejects timestamps more than five minutes old. Retries reuse the
same `webhook-id`, so store recent ids and ignore repeats. Respond with a 2xx
quickly; failed deliveries are retried twice and then recorded under
`/api/notification-attempts`.
