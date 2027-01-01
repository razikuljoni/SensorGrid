import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { resolveActor } from '@/lib/actor';
import { canManageMembers } from '@/lib/roles';
import {
  auditMemberAction,
  inviteExpiry,
  loadMembersResponse,
  newInviteToken,
} from '@/lib/members-server';

export const dynamic = 'force-dynamic';

// POST /api/org/members/invitations/[invitationId]/resend — "resend" without
// a mailer means minting a fresh link: the token rotates (the old link stops
// working immediately) and the 7-day expiry restarts. The caller shares the
// new link themselves; no email is sent.
export async function POST(
  _req: NextRequest,
  ctx: { params: Promise<{ invitationId: string }> }
) {
  const { invitationId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  if (!canManageMembers(actor.role)) {
    return error(`Role ${actor.role} cannot resend invitations`, 403);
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
    data: { token: newInviteToken(), expiresAt: inviteExpiry() },
  });
  await auditMemberAction(actor, 'member.invite.resend', invitation.id, invitation.email, {
    email: invitation.email,
    role: invitation.role,
  });

  return ok(await loadMembersResponse(actor));
}
