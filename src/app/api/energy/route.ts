import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { requireEnergyActor } from '@/lib/energy-route';
import { getEnergy } from '@/lib/energy-server';
import { isEnergyRange } from '@/lib/energy';

export const dynamic = 'force-dynamic';

// GET /api/energy?range=today|7d|30d — window totals, estimated cost at
// the org tariff, live draw, daily bars and per-device breakdown.
// Any member may view.
export async function GET(req: NextRequest) {
  const guard = await requireEnergyActor();
  if ('response' in guard) return guard.response;
  const range = req.nextUrl.searchParams.get('range') ?? '7d';
  if (!isEnergyRange(range)) return error('range must be today, 7d or 30d');
  return ok(await getEnergy(guard.actor, range));
}
