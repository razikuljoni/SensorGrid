import { randomBytes } from 'node:crypto';
import { db } from '@/lib/db';
import type { Actor } from '@/lib/actor';
import { canManageMembers, INVITE_TTL_DAYS, isInvitationExpired } from '@/lib/roles';
import type { InvitationDTO, MembersResponseDTO, OrgRole } from '@/lib/types';

// ─── Members & invitations: server helpers ───────────────────────────────────
// Shared by the /api/org/members routes. Everything is scoped to the actor's
// organization (resolved through src/lib/actor.ts), never to a client-supplied
// org id, so a member id from another workspace simply does not exist here.

export function newInviteToken(): string {
  return randomBytes(32).toString('base64url');
}

export function inviteExpiry(from = new Date()): Date {
  return new Date(from.getTime() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function invitePath(token: string): string {
  return `/invite/${token}`;
}

interface InvitationRow {
  id: string;
  email: string;
  role: string;
  token: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
}

/**
 * The invite link embeds the token, which is a bearer credential: it is only
 * serialized for actors who can manage members. Read-only members see that an
 * invitation is pending, never the link itself.
 */
export function toInvitationDTO(inv: InvitationRow, includeLink: boolean): InvitationDTO {
  return {
    id: inv.id,
    email: inv.email,
    role: inv.role as OrgRole,
    status: inv.status as InvitationDTO['status'],
    expired: inv.status === 'PENDING' && isInvitationExpired(inv.expiresAt),
    createdAt: inv.createdAt.toISOString(),
    expiresAt: inv.expiresAt.toISOString(),
    invitePath: includeLink && inv.status === 'PENDING' ? invitePath(inv.token) : null,
  };
}

export async function countOwners(organizationId: string): Promise<number> {
  return db.organizationMember.count({ where: { organizationId, role: 'OWNER' } });
}

export async function auditMemberAction(
  actor: Actor,
  action: string,
  targetId: string | null,
  targetName: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action,
      targetType: 'USER',
      targetId,
      targetName,
      metadata: JSON.stringify(metadata),
    },
  });
}

export async function loadMembersResponse(actor: Actor): Promise<MembersResponseDTO> {
  const [org, members, invitations, activity] = await Promise.all([
    db.organization.findUnique({ where: { id: actor.organizationId } }),
    db.organizationMember.findMany({
      where: { organizationId: actor.organizationId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    }),
    db.invitation.findMany({
      where: { organizationId: actor.organizationId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
    }),
    // Last activity per member from the audit trail (sign-ins, commands,
    // member changes…). Members with no recorded activity report null.
    db.auditLog.groupBy({
      by: ['actorId'],
      where: { organizationId: actor.organizationId, actorId: { not: null } },
      _max: { createdAt: true },
    }),
  ]);

  const lastActiveByUser = new Map<string, Date>();
  for (const row of activity) {
    if (row.actorId && row._max.createdAt) lastActiveByUser.set(row.actorId, row._max.createdAt);
  }

  const canManage = canManageMembers(actor.role);
  const roleOrder: Record<string, number> = {
    OWNER: 0,
    ADMIN: 1,
    ENGINEER: 2,
    OPERATOR: 3,
    VIEWER: 4,
  };

  return {
    organization: {
      id: actor.organizationId,
      name: org?.name ?? 'SensorGrid HQ',
      slug: org?.slug ?? '',
    },
    actor: { userId: actor.userId, role: actor.role, canManage },
    members: members
      .map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        role: m.role as OrgRole,
        joinedAt: m.createdAt.toISOString(),
        lastActiveAt: lastActiveByUser.get(m.userId)?.toISOString() ?? null,
        isYou: m.userId === actor.userId,
      }))
      .sort(
        (a, b) =>
          (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9) || a.name.localeCompare(b.name)
      ),
    invitations: invitations.map((inv) => toInvitationDTO(inv, canManage)),
  };
}
