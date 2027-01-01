import { ok, error } from '@/lib/api';
import { resolveActor } from '@/lib/actor';
import { loadMembersResponse } from '@/lib/members-server';

export const dynamic = 'force-dynamic';

// GET /api/org/members — roster + pending invitations for the actor's
// organization. Any member may view; invite links are only included for
// OWNER/ADMIN actors (see toInvitationDTO).
export async function GET() {
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  return ok(await loadMembersResponse(actor));
}
