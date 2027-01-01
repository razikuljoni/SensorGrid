import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import {
  assertPublicWebhookUrl,
  auditDeveloperAction,
  toWebhookDTO,
} from '@/lib/developer-server';
import { parseWebhookEvents } from '@/lib/developer';

export const dynamic = 'force-dynamic';

async function findOwnWebhook(organizationId: string, id: string) {
  return db.webhook.findFirst({ where: { id, organizationId } });
}

// PATCH /api/developer/webhooks/[id] — enable/disable, change events or URL.
// A new URL goes through the same SSRF guard as creation.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await ctx.params;
  const webhook = await findOwnWebhook(actor.organizationId, id);
  if (!webhook) return error('Webhook not found', 404);
  const body = await req.json().catch(() => ({}));

  const data: Record<string, unknown> = {};
  if (body.enabled !== undefined) data.enabled = Boolean(body.enabled);
  if (body.events !== undefined) {
    const parsed = parseWebhookEvents(body.events);
    if ('error' in parsed) return error(parsed.error);
    data.events = JSON.stringify(parsed.events);
  }
  if (body.url !== undefined) {
    const checked = await assertPublicWebhookUrl(typeof body.url === 'string' ? body.url : '');
    if ('error' in checked) return error(checked.error);
    data.url = checked.url;
  }
  if (body.description !== undefined) {
    data.description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim().slice(0, 200)
        : null;
  }
  const updated = await db.webhook.update({ where: { id: webhook.id }, data });
  await auditDeveloperAction(actor, 'developer.webhook.update', webhook.id, updated.url, {
    fields: Object.keys(data),
  });
  return ok({ webhook: toWebhookDTO(updated, null) });
}

// DELETE /api/developer/webhooks/[id] — remove endpoint and its delivery log.
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { id } = await ctx.params;
  const webhook = await findOwnWebhook(actor.organizationId, id);
  if (!webhook) return error('Webhook not found', 404);
  await db.webhook.delete({ where: { id: webhook.id } });
  await auditDeveloperAction(actor, 'developer.webhook.delete', webhook.id, webhook.url);
  return ok({ deleted: true });
}
