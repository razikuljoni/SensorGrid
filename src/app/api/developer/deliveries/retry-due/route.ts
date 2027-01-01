import { ok } from '@/lib/api';
import { requireDeveloperAdmin } from '@/lib/developer-route';
import { processDueRetries } from '@/lib/developer-server';

export const dynamic = 'force-dynamic';

// POST /api/developer/deliveries/retry-due — process due retries now.
// Point cron at this (admin session) for reliable delivery; without it,
// retries only run opportunistically. See docs/developer-api.md.
export async function POST() {
  const guard = await requireDeveloperAdmin();
  if ('response' in guard) return guard.response;
  const attempted = await processDueRetries(guard.actor.organizationId, 50);
  return ok({ attempted });
}
