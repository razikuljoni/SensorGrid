import { error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import { canExportReports, canManageReports } from '@/lib/reports';

// Shared guards for /api/reports/* — org always resolved from the actor
// (never a client-supplied id). Viewing/downloading is open to every member
// (VIEWER is read-only dashboards & reports); changing schedules needs
// ENGINEER. See the role matrix in src/lib/roles.ts.
export async function requireReportsActor(
  manage = false
): Promise<{ actor: Actor } | { response: ReturnType<typeof error> }> {
  const actor = await resolveActor();
  if (!actor) return { response: error('Not signed in', 401) };
  if (!canExportReports(actor.role)) {
    return { response: error(`Role ${actor.role} cannot export reports`, 403) };
  }
  if (manage && !canManageReports(actor.role)) {
    return {
      response: error(`Role ${actor.role} cannot manage report schedules`, 403),
    };
  }
  return { actor };
}
