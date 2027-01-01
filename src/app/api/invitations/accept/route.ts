import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { isInvitationExpired } from '@/lib/roles';

export const dynamic = 'force-dynamic';

// POST /api/invitations/accept { token, name } — redeem an invite link.
// The token is the credential (32 random bytes, 7-day expiry, single use):
// accepting creates the user if needed, adds the membership with the invited
// role, and burns the invitation. There is no password/session system yet —
// sign-in still resolves to the demo operator (see src/lib/actor.ts) — so no
// password is collected here; that lands with real session auth.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!token) return error('Invitation link is invalid', 400);
  if (!name) return error('Enter your name', 400);

  const invitation = await db.invitation.findUnique({ where: { token } });
  if (!invitation) return error('Invitation link is invalid', 404);
  if (invitation.status === 'REVOKED') return error('This invitation was revoked', 410);
  if (invitation.status === 'ACCEPTED') return error('This invitation was already used', 410);
  if (isInvitationExpired(invitation.expiresAt)) {
    return error('This invitation has expired — ask for a new link', 410);
  }

  const org = await db.organization.findUnique({ where: { id: invitation.organizationId } });
  if (!org) return error('Organization not found', 404);

  const existingUser = await db.user.findUnique({ where: { email: invitation.email } });
  if (existingUser) {
    const membership = await db.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId: org.id, userId: existingUser.id },
      },
    });
    if (membership) return error('You are already a member of this workspace', 409);
  }

  const user =
    existingUser ??
    (await db.user.create({
      data: { email: invitation.email, name, role: invitation.role },
    }));

  await db.$transaction([
    db.organizationMember.create({
      data: { organizationId: org.id, userId: user.id, role: invitation.role },
    }),
    db.invitation.update({ where: { id: invitation.id }, data: { status: 'ACCEPTED' } }),
    db.auditLog.create({
      data: {
        organizationId: org.id,
        actorId: user.id,
        actorName: user.name,
        action: 'member.invite.accept',
        targetType: 'USER',
        targetId: user.id,
        targetName: user.name,
        metadata: JSON.stringify({ email: invitation.email, role: invitation.role }),
      },
    }),
  ]);

  return ok({
    organization: { id: org.id, name: org.name },
    member: { name: user.name, email: user.email, role: invitation.role },
  });
}
