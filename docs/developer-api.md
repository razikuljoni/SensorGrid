# Developer API keys & webhooks

Programmatic access to a SensorGrid workspace. Managed in the dashboard under
**System → Developer** (OWNER/ADMIN only).

## API keys

Create a key in the dashboard, pick scopes, and copy it — it is shown **once**.
Only a SHA-256 hash is stored, so a lost key cannot be recovered; revoke it
and create a new one. Keys look like `sg_live_…` (or `sg_test_…`).

```bash
curl https://your-sensorgrid.example/api/devices \
  -H "Authorization: Bearer sg_live_…"
```

| Scope                 | Grants                      |
| --------------------- | --------------------------- |
| `devices:read`        | List and inspect devices    |
| `telemetry:read`      | Read telemetry series       |
| `alerts:read`         | Read alert rules and events |
| `commands:write`      | Send device commands        |
| `automations:execute` | Trigger automations         |

A request carrying an `Authorization: Bearer sg_…` header is authenticated as
that key: revoked/expired keys get `401`, a missing scope gets `403`, and
`lastUsedAt` is updated. Revoking a key takes effect immediately.

> Scope enforcement currently covers the device list and device commands
> routes; other routes still resolve the signed-in/demo actor. Treat keys as
> scoped credentials for those routes, not as a general login replacement.

## Webhooks

Add an HTTPS endpoint, choose events, and copy the signing secret — shown
**once**; only its SHA-256 hash is stored.

Events: `alert.triggered`, `alert.resolved`, `device.online`,
`device.offline`, `automation.executed`, `scene.applied`, plus `webhook.test` for test pings.

Each delivery is a `POST` with a JSON body
`{ "id", "event", "createdAt", "organizationId", "data": { … } }` and headers:

- `X-SensorGrid-Event` — the event name
- `X-SensorGrid-Delivery` — delivery id (use it to deduplicate)
- `X-SensorGrid-Timestamp` — Unix seconds when the attempt was sent
- `X-SensorGrid-Signature` — `sha256=<hex HMAC-SHA256>`

The HMAC key is `SHA-256(signing secret)` (raw bytes), and the signed message
is `<timestamp>.<raw request body>`. Verify with a constant-time compare and
reject timestamps older than ~5 minutes:

```js
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

function verify(secret, timestamp, rawBody, signatureHeader) {
  const key = createHash('sha256').update(secret).digest();
  const expected =
    'sha256=' + createHmac('sha256', key).update(`${timestamp}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader ?? '');
  return a.length === b.length && timingSafeEqual(a, b);
}
```

### Delivery & retries — honest semantics

There is **no background worker**. A delivery row is written first, then
attempted inline (5s timeout, redirects are not followed, any non-2xx is a
failure). Failures retry with backoff (1m, 5m, 30m, 2h; 5 attempts max), but
a retry only runs when someone retries it from the Delivery Log, when an
admin opens System → Developer (due retries are processed opportunistically),
or when you call `POST /api/developer/deliveries/retry-due` from cron with an
admin session. For reliable delivery, schedule that endpoint (e.g. every
minute) or run your own poller against `WebhookDelivery`.

### SSRF guard

Endpoint URLs must be HTTPS, carry no embedded credentials, and resolve only
to public IPs — private, loopback, link-local, CGNAT, multicast, and
reserved ranges (IPv4 and IPv6) are rejected at creation **and** re-checked
before every delivery. Self-hosters who genuinely need a LAN endpoint can set
`SENSORGRID_ALLOW_PRIVATE_WEBHOOKS=1`, which also permits plain HTTP; only do
this on a trusted network, as it re-opens SSRF to your LAN.

Known limit: DNS is re-resolved before delivery, but the connection itself
still resolves again, so a hostile DNS server could theoretically rebind
between check and connect (TOCTOU). Pinning the validated IP is future work.

## Database migration (self-hosters)

This feature adds three tables (`ApiKey`, `Webhook`, `WebhookDelivery`) —
additive only, no changes to existing tables.

- **Existing install created with `db push`** (no migration history):
  `prisma migrate deploy` refuses a non-empty database without a baseline
  (P3005), so apply the SQL directly, then record it:
  ```bash
  pnpm exec prisma db execute --schema prisma/schema.prisma \
    --file prisma/migrations/20270101120000_developer_api_keys_webhooks/migration.sql
  pnpm exec prisma migrate resolve --applied 20270101120000_developer_api_keys_webhooks
  ```
- **Already ran `db push` after updating**: the tables exist, so skip the
  SQL and run only the `migrate resolve --applied …` command above.
- **Fresh install**: there is no baseline migration for the rest of the
  schema yet — use `pnpm run db:push` for first-time setup, then the
  resolve command above.

Pick one path; running both `db push` and the migration SQL for the same
change will fail on the already-existing tables.

### Device credentials

`DeviceCredential.password` historically held plaintext demo passwords. The
API never serializes credentials, and the seed now stores only a
`sha256:…` hash of a random password. Existing rows still contain whatever
was seeded before — rotate/re-seed device credentials on real installs, and
treat the column as a hash, never a recoverable password.
