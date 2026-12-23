# Webhooks

A webhook destination sends a signed `POST` to your HTTPS endpoint each time an
identity attached to it receives mail. It follows the
[Standard Webhooks](https://www.standardwebhooks.com) spec, so any of its
libraries can verify the requests.

## Create one

```bash
curl -X POST https://your-worker.example.com/api/destinations \
  -H "Content-Type: application/json" --cookie "..." \
  -d '{"provider":"webhook","label":"My app","config":{"url":"https://example.com/hooks/nymveil"}}'
```

The response includes `signingSecret` (`whsec_...`). It is shown only once.
Then attach the destination to identities with
`PUT /api/identities/{identityId}/destinations/{destinationId}`.

If the secret leaks, rotate it with
`POST /api/destinations/{destinationId}/signing-secret`. The old secret stops
working immediately.

## Payload

```json
{
  "type": "message.received",
  "timestamp": "2026-12-22T10:00:00.000Z",
  "data": {
    "identity": { "id": "...", "address": "shop-k2x9@example.com", "label": "Shop" },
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
