import { error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import { canEditFloorplan, canViewFloorplan } from '@/lib/floorplan';

// Shared guards for /api/floorplan/* — org always resolved from the actor
// (never a client-supplied id). Viewing is open to every member; moving
// pins or changing the background image needs ENGINEER. See the role
// matrix in src/lib/roles.ts.
export async function requireFloorplanActor(
  edit = false
): Promise<{ actor: Actor } | { response: ReturnType<typeof error> }> {
  const actor = await resolveActor();
  if (!actor) return { response: error('Not signed in', 401) };
  if (!canViewFloorplan(actor.role)) {
    return { response: error(`Role ${actor.role} cannot view the floorplan`, 403) };
  }
  if (edit && !canEditFloorplan(actor.role)) {
    return {
      response: error(`Role ${actor.role} cannot edit the floorplan layout`, 403),
    };
  }
  return { actor };
}
