import { db } from '@/lib/db';
import { DEMO_ORG_ID, DEMO_USER_ID } from '@/lib/api';
import type { OrgRole } from '@/lib/types';

// ─── Actor resolution + role checks ──────────────────────────────────────────
// SensorGrid currently runs a single seeded demo workspace: there is no real
// session yet (login always resolves to the demo operator). The actor is
// still resolved from the database — user + OrganizationMember role — so
// every guarded route enforces the same role matrix a real session will use.
// When session auth lands, only this resolver changes; callers stay the same.

export interface Actor {
  userId: string;
  name: string;
  organizationId: string;
  role: OrgRole;
}

const ROLE_RANK: Record<OrgRole, number> = {
  VIEWER: 0,
  OPERATOR: 1,
  ENGINEER: 2,
  ADMIN: 3,
  OWNER: 4,
};

/**
 * Minimum role allowed to change device state (desired state, commands).
 * Matches the Members role matrix: operators acknowledge alerts and run
 * scenes, engineers and above send commands / apply twin state.
 */
export const DEVICE_WRITE_MIN_ROLE: OrgRole = 'ENGINEER';

export function hasRole(actor: Actor, minimum: OrgRole): boolean {
  return ROLE_RANK[actor.role] >= ROLE_RANK[minimum];
}

export async function resolveActor(): Promise<Actor | null> {
  const membership = await db.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId: DEMO_ORG_ID, userId: DEMO_USER_ID },
    },
    include: { user: true },
  });
  if (!membership) return null;
  return {
    userId: membership.userId,
    name: membership.user.name,
    organizationId: membership.organizationId,
    role: membership.role as OrgRole,
  };
}
