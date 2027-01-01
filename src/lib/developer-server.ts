import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { db } from '@/lib/db';
import { roleAtLeast } from '@/lib/roles';
import type { Actor } from '@/lib/actor';
import {
  isIpLiteral,
  isPrivateIp,
  keyPrefix,
  maskKey,
  retryDelayMs,
  validateWebhookUrl,
  WEBHOOK_MAX_ATTEMPTS,
  type ApiScope,
  type KeyEnvironment,
  type WebhookEventName,
} from '@/lib/developer';
import type {
  ApiKeyDTO,
  DeveloperResponseDTO,
  OrgRole,
  WebhookDeliveryDTO,
  WebhookDTO,
} from '@/lib/types';

// ─── Developer API keys & webhooks: server engine ───────────────────────────
// Secrets are shown once and never stored: API keys and webhook signing
// secrets persist only as SHA-256 hashes. For webhooks the hash doubles as
// the HMAC key (receivers derive it from the secret — see
// docs/developer-api.md), so the database never holds a usable plaintext.
//
// Delivery is best-effort with no background worker: a delivery row is
// written first, attempted inline, and failures are retried when due and
// something asks (manual retry, opening the Developer screen, or the
// retry-due endpoint from cron). The UI and docs say exactly this.

/** OWNER/ADMIN manage API keys & webhooks (role matrix in src/lib/roles.ts). */
export function canManageDeveloper(role: OrgRole): boolean {
  return roleAtLeast(role, 'ADMIN');
}

export function allowPrivateWebhooks(): boolean {
  return process.env.SENSORGRID_ALLOW_PRIVATE_WEBHOOKS === '1';
}

// ─── Secret generation & hashing ─────────────────────────────────────────────

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export interface GeneratedApiKey {
  /** Plaintext — return to the creator once, never persist or log. */
  plaintext: string;
  prefix: string;
  keyHash: string;
  lastFour: string;
}

export function generateApiKey(env: KeyEnvironment): GeneratedApiKey {
  const prefix = keyPrefix(env);
  const plaintext = `${prefix}_${randomBytes(24).toString('base64url')}`;
  return {
    plaintext,
    prefix,
    keyHash: sha256Hex(plaintext),
    lastFour: plaintext.slice(-4),
  };
}

export interface GeneratedWebhookSecret {
  plaintext: string;
  secretHash: string;
  secretLastFour: string;
}

export function generateWebhookSecret(): GeneratedWebhookSecret {
  const plaintext = `whsec_${randomBytes(24).toString('base64url')}`;
  return {
    plaintext,
    secretHash: sha256Hex(plaintext),
    secretLastFour: plaintext.slice(-4),
  };
}

/**
 * Signature header value for a delivery attempt. Signed message is
 * `<timestamp>.<raw body>`; key is the stored SHA-256(secret) bytes.
 */
export function signWebhookPayload(
  secretHashHex: string,
  timestampSeconds: number,
  rawBody: string
): string {
  const key = Buffer.from(secretHashHex, 'hex');
  const mac = createHmac('sha256', key).update(`${timestampSeconds}.${rawBody}`).digest('hex');
  return `sha256=${mac}`;
}

/** Receiver-side verification, exported for tests and self-hosters. */
export function verifyWebhookSignature(
  secret: string,
  timestampSeconds: number,
  rawBody: string,
  signatureHeader: string | null | undefined
): boolean {
  if (!signatureHeader) return false;
  const expected = signWebhookPayload(sha256Hex(secret), timestampSeconds, rawBody);
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ─── API-key authentication ──────────────────────────────────────────────────

export interface ApiKeyAuth {
  keyId: string;
  organizationId: string;
  name: string;
  scopes: ApiScope[];
}

export type ApiKeyAuthResult =
  | { kind: 'none' } // no Bearer sg_… header — caller uses its normal actor path
  | { kind: 'ok'; auth: ApiKeyAuth }
  | { kind: 'error'; status: number; message: string };

/**
 * Authenticates `Authorization: Bearer sg_live_…` when present. Routes call
 * this first: 'none' means fall through to the session/demo actor, 'error'
 * means reject (a presented-but-invalid key never silently downgrades to
 * the demo actor), 'ok' means enforce the required scope.
 */
export async function authenticateApiKey(
  req: Request,
  requiredScope: ApiScope
): Promise<ApiKeyAuthResult> {
  const header = req.headers.get('authorization');
  if (!header) return { kind: 'none' };
  const match = /^Bearer\s+(sg_(?:live|test)_\S+)$/.exec(header.trim());
  if (!match) return { kind: 'none' };
  const key = await db.apiKey.findUnique({ where: { keyHash: sha256Hex(match[1]) } });
  if (!key || key.revokedAt) {
    return { kind: 'error', status: 401, message: 'Invalid or revoked API key' };
  }
  if (key.expiresAt && key.expiresAt.getTime() <= Date.now()) {
    return { kind: 'error', status: 401, message: 'API key has expired' };
  }
  const scopes = safeJsonArray(key.scopes) as ApiScope[];
  if (!scopes.includes(requiredScope)) {
    return {
      kind: 'error',
      status: 403,
      message: `API key is missing the ${requiredScope} scope`,
    };
  }
  // Best-effort last-used stamp; never fail the request over it.
  db.apiKey
    .update({ where: { id: key.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);
  return {
    kind: 'ok',
    auth: { keyId: key.id, organizationId: key.organizationId, name: key.name, scopes },
  };
}

// ─── SSRF guard (DNS half) ───────────────────────────────────────────────────

/**
 * Resolves the endpoint host and rejects if any address is private or
 * reserved. Runs at creation and again before every delivery. Known limit:
 * the fetch resolves once more, so a hostile DNS could rebind in between
 * (TOCTOU) — documented in docs/developer-api.md.
 */
export async function assertPublicWebhookUrl(
  rawUrl: string
): Promise<{ url: string } | { error: string }> {
  const allowPrivate = allowPrivateWebhooks();
  const checked = validateWebhookUrl(rawUrl, { allowPrivate });
  if ('error' in checked) return checked;
  if (allowPrivate) return checked;
  const host = new URL(checked.url).hostname.replace(/^\[|\]$/g, '');
  if (isIpLiteral(host)) return checked; // literal already range-checked
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    return { error: `Could not resolve webhook host: ${host}` };
  }
  if (addresses.length === 0) return { error: `Could not resolve webhook host: ${host}` };
  if (addresses.some((a) => isPrivateIp(a.address))) {
    return { error: 'Webhook host resolves to a private or reserved IP address' };
  }
  return checked;
}

// ─── Delivery engine ─────────────────────────────────────────────────────────

const DELIVERY_TIMEOUT_MS = 5_000;

interface WebhookRow {
  id: string;
  organizationId: string;
  url: string;
  events: string;
  secretHash: string;
  enabled: boolean;
}

/**
 * Emits an event to every enabled webhook subscribed to it in the org.
 * Writes delivery rows first, then attempts each inline (best-effort).
 * Never throws into the caller — a broken endpoint must not break the
 * alert/automation that emitted the event.
 */
export async function emitWebhookEvent(
  organizationId: string,
  event: WebhookEventName,
  data: Record<string, unknown>
): Promise<void> {
  try {
    const webhooks = await db.webhook.findMany({
      where: { organizationId, enabled: true },
    });
    const subscribed = webhooks.filter((w) => safeJsonArray(w.events).includes(event));
    await Promise.all(
      subscribed.map(async (webhook) => {
        const delivery = await createDelivery(webhook, event, data);
        await attemptDelivery(delivery.id);
      })
    );
  } catch (err) {
    console.error(`[webhooks] emit ${event} failed`, err);
  }
}

export async function createDelivery(
  webhook: { id: string; organizationId: string },
  event: string,
  data: Record<string, unknown>
) {
  // The payload is frozen at creation so retries send identical bytes
  // (only the timestamp/signature change per attempt).
  const payload = JSON.stringify({
    id: '', // filled below once the row id exists
    event,
    createdAt: new Date().toISOString(),
    organizationId: webhook.organizationId,
    data,
  });
  const delivery = await db.webhookDelivery.create({
    data: { webhookId: webhook.id, event, payload, maxAttempts: WEBHOOK_MAX_ATTEMPTS },
  });
  const finalPayload = JSON.stringify({ ...JSON.parse(payload), id: delivery.id });
  return db.webhookDelivery.update({
    where: { id: delivery.id },
    data: { payload: finalPayload },
  });
}

/**
 * One delivery attempt: SSRF re-check, signed POST (no redirects, 5s
 * timeout), then record outcome + schedule the next retry if any remain.
 */
export async function attemptDelivery(deliveryId: string): Promise<void> {
  const delivery = await db.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { webhook: true },
  });
  if (!delivery || delivery.status === 'DELIVERED') return;
  const webhook = delivery.webhook;
  const attempt = delivery.attempt + 1;
  const started = Date.now();

  const fail = async (
    error: string,
    responseStatus: number | null,
    responseBody: string | null
  ) => {
    const delay = retryDelayMs(attempt);
    await db.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        attempt,
        status: delay === null ? 'FAILED' : 'RETRYING',
        responseStatus,
        responseBody,
        error,
        durationMs: Date.now() - started,
        nextRetryAt: delay === null ? null : new Date(Date.now() + delay),
      },
    });
    await db.webhook.update({
      where: { id: webhook.id },
      data: { failureCount: { increment: 1 }, lastDeliveryAt: new Date() },
    });
  };

  if (!webhook.enabled && delivery.event !== 'webhook.test') {
    await fail('Webhook is disabled', null, null);
    return;
  }

  const checked = await assertPublicWebhookUrl(webhook.url);
  if ('error' in checked) {
    await fail(`Blocked by SSRF guard: ${checked.error}`, null, null);
    return;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  try {
    const res = await fetch(checked.url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'SensorGrid-Webhooks/1.0',
        'X-SensorGrid-Event': delivery.event,
        'X-SensorGrid-Delivery': delivery.id,
        'X-SensorGrid-Timestamp': String(timestamp),
        'X-SensorGrid-Signature': signWebhookPayload(
          webhook.secretHash,
          timestamp,
          delivery.payload
        ),
      },
      body: delivery.payload,
    });
    const body = (await res.text().catch(() => '')).slice(0, 500);
    if (res.status >= 200 && res.status < 300) {
      await db.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          attempt,
          status: 'DELIVERED',
          responseStatus: res.status,
          responseBody: body || null,
          error: null,
          durationMs: Date.now() - started,
          nextRetryAt: null,
          deliveredAt: new Date(),
        },
      });
      await db.webhook.update({
        where: { id: webhook.id },
        data: { failureCount: 0, lastDeliveryAt: new Date() },
      });
    } else {
      await fail(`Endpoint returned ${res.status}`, res.status, body || null);
    }
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? `Timed out after ${DELIVERY_TIMEOUT_MS}ms`
        : err instanceof Error
          ? err.message
          : 'Delivery failed';
    await fail(message, null, null);
  }
}

/**
 * Processes due retries for an org (bounded batch). Called opportunistically
 * when an admin loads the Developer screen and from the retry-due endpoint
 * (cron). Returns how many deliveries were attempted.
 */
export async function processDueRetries(organizationId: string, limit = 20): Promise<number> {
  const due = await db.webhookDelivery.findMany({
    where: {
      status: 'RETRYING',
      nextRetryAt: { lte: new Date() },
      webhook: { organizationId },
    },
    orderBy: { nextRetryAt: 'asc' },
    take: limit,
    select: { id: true },
  });
  for (const row of due) {
    await attemptDelivery(row.id).catch(() => undefined);
  }
  return due.length;
}

// ─── DTOs & screen payload ───────────────────────────────────────────────────

function safeJsonArray(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toApiKeyDTO(row: {
  id: string;
  name: string;
  environment: string;
  prefix: string;
  lastFour: string;
  scopes: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdBy?: { name: string } | null;
}): ApiKeyDTO {
  return {
    id: row.id,
    name: row.name,
    environment: row.environment === 'test' ? 'test' : 'live',
    maskedKey: maskKey(row.prefix, row.lastFour),
    scopes: safeJsonArray(row.scopes),
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdByName: row.createdBy?.name ?? null,
  };
}

export function toWebhookDTO(
  row: {
    id: string;
    url: string;
    description: string | null;
    events: string;
    secretLastFour: string;
    enabled: boolean;
    failureCount: number;
    lastDeliveryAt: Date | null;
    createdAt: Date;
  },
  lastDelivery: WebhookDTO['lastDelivery']
): WebhookDTO {
  return {
    id: row.id,
    url: row.url,
    description: row.description,
    events: safeJsonArray(row.events),
    enabled: row.enabled,
    maskedSecret: `whsec_••••••••${row.secretLastFour}`,
    failureCount: row.failureCount,
    lastDeliveryAt: row.lastDeliveryAt?.toISOString() ?? null,
    lastDelivery,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toDeliveryDTO(row: {
  id: string;
  webhookId: string;
  event: string;
  status: string;
  attempt: number;
  maxAttempts: number;
  responseStatus: number | null;
  error: string | null;
  durationMs: number | null;
  nextRetryAt: Date | null;
  deliveredAt: Date | null;
  createdAt: Date;
  webhook: { url: string };
}): WebhookDeliveryDTO {
  return {
    id: row.id,
    webhookId: row.webhookId,
    webhookUrl: row.webhook.url,
    event: row.event,
    status: row.status as WebhookDeliveryDTO['status'],
    attempt: row.attempt,
    maxAttempts: row.maxAttempts,
    responseStatus: row.responseStatus,
    error: row.error,
    durationMs: row.durationMs,
    nextRetryAt: row.nextRetryAt?.toISOString() ?? null,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function loadDeveloperResponse(actor: Actor): Promise<DeveloperResponseDTO> {
  const [org, keys, webhooks, deliveries] = await Promise.all([
    db.organization.findUnique({ where: { id: actor.organizationId } }),
    db.apiKey.findMany({
      where: { organizationId: actor.organizationId },
      include: { createdBy: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.webhook.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: { createdAt: 'asc' },
      include: {
        deliveries: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            status: true,
            responseStatus: true,
            durationMs: true,
            attempt: true,
            maxAttempts: true,
            createdAt: true,
          },
        },
      },
    }),
    db.webhookDelivery.findMany({
      where: { webhook: { organizationId: actor.organizationId } },
      include: { webhook: { select: { url: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  ]);

  return {
    organization: {
      id: actor.organizationId,
      name: org?.name ?? 'SensorGrid HQ',
      slug: org?.slug ?? '',
    },
    actor: { userId: actor.userId, role: actor.role, canManage: canManageDeveloper(actor.role) },
    apiKeys: keys.map(toApiKeyDTO),
    webhooks: webhooks.map((w) => {
      const last = w.deliveries[0];
      return toWebhookDTO(
        w,
        last
          ? {
              status: last.status as WebhookDTO['lastDelivery'] extends { status: infer S }
                ? S
                : never,
              responseStatus: last.responseStatus,
              durationMs: last.durationMs,
              attempt: last.attempt,
              maxAttempts: last.maxAttempts,
              createdAt: last.createdAt.toISOString(),
            }
          : null
      );
    }),
    deliveries: deliveries.map(toDeliveryDTO),
  };
}

export async function auditDeveloperAction(
  actor: Actor,
  action: string,
  targetId: string | null,
  targetName: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action,
      targetType: 'DEVELOPER',
      targetId,
      targetName,
      metadata: JSON.stringify(metadata),
    },
  });
}
