import { NextRequest } from 'next/server';
import { ok, error } from '@/lib/api';
import { requireSceneActor } from '@/lib/scenes-route';
import { deleteScene, setSceneEnabled, updateScene } from '@/lib/scenes-server';
import { validateSceneInput } from '@/lib/scenes';

export const dynamic = 'force-dynamic';

// PATCH /api/scenes/[id] — full edit (name/description/icon/schedule/
// actions) or a bare { enabled } toggle arming/disarming the schedule.
// ENGINEER+ either way: the toggle changes shared workspace state.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireSceneActor('edit');
  if ('response' in guard) return guard.response;
  const { id } = await ctx.params;
  const body = await req.json().catch(() => null);

  if (body && typeof body === 'object' && !('actions' in body) && 'enabled' in body) {
    if (typeof body.enabled !== 'boolean') return error('enabled must be a boolean');
    const result = await setSceneEnabled(guard.actor, id, body.enabled);
    if ('error' in result) return error(result.error, result.status);
    return ok(result);
  }

  const validated = validateSceneInput(body);
  if ('error' in validated) return error(validated.error);
  const result = await updateScene(guard.actor, id, validated);
  if ('error' in result) return error(result.error, result.status);
  return ok(result);
}

// DELETE /api/scenes/[id] — ENGINEER+. Actions cascade; device desired
// state already applied is left as-is (deleting a scene is not an undo).
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireSceneActor('edit');
  if ('response' in guard) return guard.response;
  const { id } = await ctx.params;
  const result = await deleteScene(guard.actor, id);
  if ('error' in result) return error(result.error, result.status);
  return ok(result);
}
