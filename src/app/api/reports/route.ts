import { ok } from '@/lib/api';
import { requireReportsActor } from '@/lib/reports-route';
import { loadReportsResponse } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

// GET /api/reports — saved configs, recent exports, devices, delivery status.
export async function GET() {
  const guard = await requireReportsActor();
  if ('response' in guard) return guard.response;
  return ok(await loadReportsResponse(guard.actor));
}
