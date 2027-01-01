import { error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import { canManageDeveloper } from '@/lib/developer-server';

// Shared guard for /api/developer/* — OWNER/ADMIN only, org always resolved
// from the actor (never a client-supplied id).
export async function requireDeveloperAdmin(): Promise<
  { actor: Actor } | { response: ReturnType<typeof error> }
> {
  const actor = await resolveActor();
  if (!actor) return { response: error('Not signed in', 401) };
  if (!canManageDeveloper(actor.role)) {
    return {
      response: error(`Role ${actor.role} cannot manage API keys & webhooks`, 403),
    };
  }
  return { actor };
}
