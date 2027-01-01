import { error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import { canEditTariff, canViewEnergy } from '@/lib/energy';

// Shared guards for /api/energy/* — org always resolved from the actor
// (never a client-supplied id). Viewing is open to every member; editing
// the tariff needs ENGINEER (OWNER/ADMIN/ENGINEER). See src/lib/energy.ts.
export async function requireEnergyActor(
  editTariff = false
): Promise<{ actor: Actor } | { response: ReturnType<typeof error> }> {
  const actor = await resolveActor();
  if (!actor) return { response: error('Not signed in', 401) };
  if (!canViewEnergy(actor.role)) {
    return { response: error(`Role ${actor.role} cannot view energy`, 403) };
  }
  if (editTariff && !canEditTariff(actor.role)) {
    return {
      response: error(`Role ${actor.role} cannot edit the energy tariff`, 403),
    };
  }
  return { actor };
}
