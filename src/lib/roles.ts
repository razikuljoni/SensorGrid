import type { OrgRole } from '@/lib/types';

// ─── Organization roles & RBAC rules ─────────────────────────────────────────
// Single source of truth for the Members & Roles screen, the role matrix it
// renders, and the server-side guards on the members/invitations API. Pure
// and client-safe: the UI uses the same guard functions to disable actions
// the API would reject, so the two can never drift apart.

export const ORG_ROLES: OrgRole[] = ['OWNER', 'ADMIN', 'ENGINEER', 'OPERATOR', 'VIEWER'];

export const ROLE_RANK: Record<OrgRole, number> = {
  VIEWER: 0,
  OPERATOR: 1,
  ENGINEER: 2,
  ADMIN: 3,
  OWNER: 4,
};

export const ROLE_LABEL: Record<OrgRole, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  ENGINEER: 'Engineer',
  OPERATOR: 'Operator',
  VIEWER: 'Viewer',
};

/** One-line access summary shown next to each member. */
export const ROLE_ACCESS: Record<OrgRole, string> = {
  OWNER: 'Everything, incl. billing & deletion',
  ADMIN: 'Devices, automations, members',
  ENGINEER: 'Devices, telemetry, commands',
  OPERATOR: 'Acknowledge alerts, run scenes',
  VIEWER: 'Read-only dashboards & reports',
};

/**
 * Roles that can be handed out through an invitation. OWNER is never
 * invitable — ownership is only granted by an existing owner changing a
 * member's role, so a leaked invite link can never mint an owner.
 */
export const INVITABLE_ROLES: OrgRole[] = ['ADMIN', 'ENGINEER', 'OPERATOR', 'VIEWER'];

export function isOrgRole(value: unknown): value is OrgRole {
  return typeof value === 'string' && (ORG_ROLES as string[]).includes(value);
}

export function roleAtLeast(role: OrgRole, minimum: OrgRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/** OWNER and ADMIN manage the roster; everyone else gets a read-only view. */
export function canManageMembers(role: OrgRole): boolean {
  return roleAtLeast(role, 'ADMIN');
}

/**
 * Highest role an actor may grant. Admins manage the roster but cannot mint
 * peers or superiors (no granting ADMIN/OWNER) — that stays owner-only, so
 * an admin account can never escalate itself or a friend past the owner.
 */
export function maxGrantableRole(actorRole: OrgRole): OrgRole {
  return actorRole === 'OWNER' ? 'OWNER' : 'ENGINEER';
}

export interface MemberGuardContext {
  actorRole: OrgRole;
  targetRole: OrgRole;
  isSelf: boolean;
  /** Number of OWNER members currently in the organization. */
  ownerCount: number;
}

/**
 * Returns a human-readable rejection reason, or null when the role change is
 * allowed. The API returns the reason verbatim; the UI uses it as a tooltip.
 */
export function roleChangeRejection(ctx: MemberGuardContext, newRole: OrgRole): string | null {
  if (!canManageMembers(ctx.actorRole)) {
    return `Role ${ctx.actorRole} cannot change member roles`;
  }
  if (ctx.isSelf) {
    return 'You cannot change your own role';
  }
  if (ctx.targetRole === 'OWNER' && ctx.actorRole !== 'OWNER') {
    return 'Only an owner can change an owner\u2019s role';
  }
  if (ctx.targetRole === 'OWNER' && newRole !== 'OWNER' && ctx.ownerCount <= 1) {
    return 'The last owner cannot be demoted';
  }
  if (ROLE_RANK[newRole] > ROLE_RANK[maxGrantableRole(ctx.actorRole)]) {
    return `Role ${ctx.actorRole} cannot grant ${ROLE_LABEL[newRole]}`;
  }
  return null;
}

/** Returns a rejection reason, or null when removal is allowed. */
export function memberRemovalRejection(ctx: MemberGuardContext): string | null {
  if (!canManageMembers(ctx.actorRole)) {
    return `Role ${ctx.actorRole} cannot remove members`;
  }
  if (ctx.isSelf) {
    return 'You cannot remove yourself';
  }
  if (ctx.targetRole === 'OWNER' && ctx.actorRole !== 'OWNER') {
    return 'Only an owner can remove an owner';
  }
  if (ctx.targetRole === 'OWNER' && ctx.ownerCount <= 1) {
    return 'The last owner cannot be removed';
  }
  return null;
}

/** Returns a rejection reason, or null when the invite may be created. */
export function inviteRejection(actorRole: OrgRole, inviteRole: OrgRole): string | null {
  if (!canManageMembers(actorRole)) {
    return `Role ${actorRole} cannot invite members`;
  }
  if (!INVITABLE_ROLES.includes(inviteRole)) {
    return `${ROLE_LABEL[inviteRole]} cannot be granted by invitation`;
  }
  if (ROLE_RANK[inviteRole] > ROLE_RANK[maxGrantableRole(actorRole)]) {
    return `Role ${actorRole} cannot invite a member as ${ROLE_LABEL[inviteRole]}`;
  }
  return null;
}

// ─── Invitation helpers ──────────────────────────────────────────────────────

export const INVITE_TTL_DAYS = 7;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

export function isInvitationExpired(expiresAt: Date | string, now = new Date()): boolean {
  return new Date(expiresAt).getTime() <= now.getTime();
}

// ─── Role matrix ─────────────────────────────────────────────────────────────
// Rendered by the Members screen. Each row is the minimum role that holds the
// capability, matching the server-side guards: member management requires
// ADMIN (above), device-state writes require ENGINEER (DEVICE_WRITE_MIN_ROLE
// in src/lib/actor.ts), alert acknowledgement requires OPERATOR.

export interface RoleCapability {
  label: string;
  minimumRole: OrgRole;
}

export const ROLE_MATRIX: RoleCapability[] = [
  { label: 'View dashboards & telemetry', minimumRole: 'VIEWER' },
  { label: 'Send device commands / apply twin', minimumRole: 'ENGINEER' },
  { label: 'Acknowledge alerts, run scenes', minimumRole: 'OPERATOR' },
  { label: 'Export reports (CSV/JSON)', minimumRole: 'VIEWER' },
  { label: 'Schedule reports', minimumRole: 'ENGINEER' },
  { label: 'Edit floorplan layout', minimumRole: 'ENGINEER' },
  { label: 'Edit energy tariff', minimumRole: 'ENGINEER' },
  { label: 'Create / edit scenes', minimumRole: 'ENGINEER' },
  { label: 'Manage API keys & webhooks', minimumRole: 'ADMIN' },
  { label: 'Invite / remove members', minimumRole: 'ADMIN' },
];

export function roleHasCapability(role: OrgRole, capability: RoleCapability): boolean {
  return roleAtLeast(role, capability.minimumRole);
}
