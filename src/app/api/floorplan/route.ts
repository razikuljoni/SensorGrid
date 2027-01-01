import { ok } from '@/lib/api';
import { requireFloorplanActor } from '@/lib/floorplan-route';
import { getFloorplan } from '@/lib/floorplan-server';

export const dynamic = 'force-dynamic';

// GET /api/floorplan — floor scopes, room rects, device pins with latest
// readings + active alerts, and the location tree. Any member may view.
export async function GET() {
  const guard = await requireFloorplanActor();
  if ('response' in guard) return guard.response;
  return ok(await getFloorplan(guard.actor));
}
