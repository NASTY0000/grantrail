# GrantRail webhooks

Partners (for example ResearchFlow) subscribe by setting a webhook URL on an API key.

## Events

| Event | When |
| --- | --- |
| `grant.created` | A grant is created (fired on activate for new awards, or on draft create). |
| `milestone.approved` | A grant officer approves submitted evidence. Disbursement to payable is posted. |
| `disbursement.sent` | A DEMO payout record is marked `SENT` and the PAYOUT ledger row is written. |
| `disbursement.failed` | Payout could not be sent (KYC pending or rail failure). |

## Envelope

```json
{
  "id": "evt_…",
  "type": "disbursement.sent",
  "created": "2026-08-28T02:00:00.000Z",
  "data": {}
}
```

## Signing

Header: `X-GrantRail-Signature: t=<unix_seconds>,v1=<hex>`

GrantRail computes:

```
HMAC_SHA256(webhook_secret, "{timestamp}.{raw_body}")
```

Verify with a 5-minute timestamp tolerance. Reject if `v1` does not match.

Also sent:

- `X-GrantRail-Event` — event type
- `X-GrantRail-Delivery` — delivery id (idempotency key)

## Retry

Failed or non-2xx deliveries are retried on this schedule (five attempts):

1. 1 minute
2. 5 minutes
3. 30 minutes
4. 2 hours
5. 24 hours

After five failures the delivery stays `FAILED`. Operators can inspect `/webhooks` in the app.

Demo note: if no webhook URL is configured on a key, events are not queued. Seeded demo key has no URL so the inbox stays quiet unless you issue a key with a URL.
