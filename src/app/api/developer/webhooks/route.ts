import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import {
  assertPublicWebhookUrl,
  auditDeveloperAction,
  generateWebhookSecret,
  toWebhookDTO,
} from '@/lib/developer-server';
import { parseWebhookEvents } from '@/lib/developer';

export const dynamic = 'force-dynamic';

// POST /api/developer/webhooks — add an endpoint. The signing secret is
// returned exactly once; only its hash is stored. The URL passes the SSRF
// guard (HTTPS, public IPs only) before anything is saved.
export async function POST(req: NextRequest) {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const body = await req.json().catch(() => ({}));

  const parsed = parseWebhookEvents(body.events);
  if ('error' in parsed) return error(parsed.error);
  const checked = await assertPublicWebhookUrl(typeof body.url === 'string' ? body.url : '');
  if ('error' in checked) return error(checked.error);
  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim().slice(0, 200)
      : null;

  const secret = generateWebhookSecret();
  const webhook = await db.webhook.create({
    data: {
      organizationId: actor.organizationId,
      createdById: actor.userId,
      url: checked.url,
      description,
      events: JSON.stringify(parsed.events),
      secretHash: secret.secretHash,
      secretLastFour: secret.secretLastFour,
    },
  });
  await auditDeveloperAction(actor, 'developer.webhook.create', webhook.id, webhook.url, {
    events: parsed.events,
  });
  return ok({ webhook: toWebhookDTO(webhook, null), secret: secret.plaintext }, 201);
}
