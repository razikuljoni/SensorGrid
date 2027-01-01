import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { resolveActor } from '@/lib/actor';
import {
  inviteRejection,
  isOrgRole,
  isValidEmail,
  normalizeEmail,
} from '@/lib/roles';
import {
  auditMemberAction,
  inviteExpiry,
  newInviteToken,
  toInvitationDTO,
} from '@/lib/members-server';

export const dynamic = 'force-dynamic';

// POST /api/org/members/invite { email, role } — create an invitation and
// return its shareable link. There is no mailer wired up, so nothing is
// emailed: the caller copies the link and sends it themselves.
export async function POST(req: NextRequest) {
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
  const role = body?.role;
  if (!isValidEmail(email)) return error('Enter a valid email address', 400);
  if (!isOrgRole(role)) return error('Choose a role for the invitation', 400);

  const rejection = inviteRejection(actor.role, role);
  if (rejection) return error(rejection, 403);

  const existingMember = await db.organizationMember.findFirst({
    where: { organizationId: actor.organizationId, user: { email } },
    include: { user: true },
  });
  if (existingMember) {
    return error(`${existingMember.user.name} is already a member`, 409);
  }

  const pending = await db.invitation.findFirst({
    where: { organizationId: actor.organizationId, email, status: 'PENDING' },
  });
  if (pending) {
    return error('An invitation for this email is already pending — resend it instead', 409);
  }

  const invitation = await db.invitation.create({
    data: {
      organizationId: actor.organizationId,
      email,
      role,
      token: newInviteToken(),
      status: 'PENDING',
      expiresAt: inviteExpiry(),
    },
  });

  await auditMemberAction(actor, 'member.invite', invitation.id, email, { email, role });

  return ok({ invitation: toInvitationDTO(invitation, true) }, 201);
}
