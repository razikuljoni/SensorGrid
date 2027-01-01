import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { resolveActor, type Actor } from '@/lib/actor';
import {
  isOrgRole,
  memberRemovalRejection,
  roleChangeRejection,
  type MemberGuardContext,
} from '@/lib/roles';
import { auditMemberAction, countOwners, loadMembersResponse } from '@/lib/members-server';
import type { OrgRole } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function loadTarget(actor: Actor, memberId: string) {
  // Org-scoped lookup: a member id from another workspace is a 404 here.
  const member = await db.organizationMember.findFirst({
    where: { id: memberId, organizationId: actor.organizationId },
    include: { user: true },
  });
  if (!member) return null;
  const ctx: MemberGuardContext = {
    actorRole: actor.role,
    targetRole: member.role as OrgRole,
    isSelf: member.userId === actor.userId,
    ownerCount: await countOwners(actor.organizationId),
  };
  return { member, ctx };
}

// PATCH /api/org/members/[memberId] { role } — change a member's role.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);

  const body = await req.json().catch(() => null);
  if (!isOrgRole(body?.role)) return error('Choose a valid role', 400);
  const newRole = body.role;

  const target = await loadTarget(actor, memberId);
  if (!target) return error('Member not found', 404);

  const rejection = roleChangeRejection(target.ctx, newRole);
  if (rejection) return error(rejection, 403);

  if (target.member.role !== newRole) {
    await db.organizationMember.update({
      where: { id: memberId },
      data: { role: newRole },
    });
    await auditMemberAction(
      actor,
      'member.role.update',
      target.member.userId,
      target.member.user.name,
      {
        email: target.member.user.email,
        from: target.member.role,
        to: newRole,
      }
    );
  }

  return ok(await loadMembersResponse(actor));
}

// DELETE /api/org/members/[memberId] — remove a member from the organization.
// The user account itself is kept; only the membership is deleted.
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);

  const target = await loadTarget(actor, memberId);
  if (!target) return error('Member not found', 404);

  const rejection = memberRemovalRejection(target.ctx);
  if (rejection) return error(rejection, 403);

  await db.organizationMember.delete({ where: { id: memberId } });
  await auditMemberAction(actor, 'member.remove', target.member.userId, target.member.user.name, {
    email: target.member.user.email,
    role: target.member.role,
  });

  return ok(await loadMembersResponse(actor));
}
