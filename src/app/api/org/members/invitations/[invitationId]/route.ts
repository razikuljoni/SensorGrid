import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { resolveActor } from '@/lib/actor';
import { canManageMembers } from '@/lib/roles';
import { auditMemberAction, loadMembersResponse } from '@/lib/members-server';

export const dynamic = 'force-dynamic';

// DELETE /api/org/members/invitations/[invitationId] — revoke a pending
// invitation. The row is kept with status REVOKED so the audit trail and the
// accept endpoint can tell "revoked" apart from "never existed".
export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ invitationId: string }> }
) {
  const { invitationId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  if (!canManageMembers(actor.role)) {
    return error(`Role ${actor.role} cannot revoke invitations`, 403);
  }

  const invitation = await db.invitation.findFirst({
    where: { id: invitationId, organizationId: actor.organizationId },
  });
  if (!invitation) return error('Invitation not found', 404);
  if (invitation.status !== 'PENDING') {
    return error(`Invitation is already ${invitation.status.toLowerCase()}`, 409);
  }

  await db.invitation.update({
    where: { id: invitationId },
    data: { status: 'REVOKED' },
  });
  await auditMemberAction(actor, 'member.invite.revoke', invitation.id, invitation.email, {
    email: invitation.email,
    role: invitation.role,
  });

  return ok(await loadMembersResponse(actor));
}
