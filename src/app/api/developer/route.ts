import { ok } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import { loadDeveloperResponse, processDueRetries } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

// GET /api/developer — keys (masked), webhooks, recent deliveries.
// OWNER/ADMIN only: even masked key metadata is admin territory.
// Due webhook retries are processed opportunistically (bounded batch) —
// there is no background worker; see docs/developer-api.md.
export async function GET() {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  await processDueRetries(guard.actor.organizationId, 3).catch(() => 0);
  return ok(await loadDeveloperResponse(guard.actor));
}
