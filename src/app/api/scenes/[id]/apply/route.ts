import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { requireSceneActor } from '@/lib/scenes-route';
import { applyScene } from '@/lib/scenes-server';

export const dynamic = 'force-dynamic';

// POST /api/scenes/[id]/apply — write every action into twin desired
// state and dispatch one command per device with the pending delta.
// OPERATOR+ (role matrix "run scenes"); a disarmed scene still applies
// manually — `enabled` only arms the daily schedule. Offline devices
// keep their delta pending in desired state (shadow semantics).
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireSceneActor('apply');
  if ('response' in guard) return guard.response;
  const { id } = await ctx.params;
  const result = await applyScene(id, guard.actor.organizationId, {
    actorId: guard.actor.userId,
    actorName: guard.actor.name,
    source: 'manual',
  });
  if (!result) return error('Scene not found', 404);
  return ok(result);
}
