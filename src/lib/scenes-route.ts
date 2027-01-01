import { error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import { canApplyScene, canEditScenes, canViewScenes } from '@/lib/scenes';

// Shared guards for /api/scenes/* — org always resolved from the actor
// (never a client-supplied id). View: any member. Apply: OPERATOR+
// (role matrix "run scenes"). Create/edit/toggle/delete: ENGINEER+.
export async function requireSceneActor(
  mode: 'view' | 'apply' | 'edit' = 'view'
): Promise<{ actor: Actor } | { response: ReturnType<typeof error> }> {
  const actor = await resolveActor();
  if (!actor) return { response: error('Not signed in', 401) };
  if (!canViewScenes(actor.role)) {
    return { response: error(`Role ${actor.role} cannot view scenes`, 403) };
  }
  if (mode === 'apply' && !canApplyScene(actor.role)) {
    return { response: error(`Role ${actor.role} cannot apply scenes`, 403) };
  }
  if (mode === 'edit' && !canEditScenes(actor.role)) {
    return { response: error(`Role ${actor.role} cannot edit scenes`, 403) };
  }
  return { actor };
}
