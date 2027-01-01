import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { toAlertEventDTO, ok, error, DEMO_ORG_ID } from '@/lib/api';
import { resolveActor, hasRole } from '@/lib/actor';

export const dynamic = 'force-dynamic';

export async function PATCH(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  // Role matrix: acknowledging alerts requires OPERATOR or above.
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  if (!hasRole(actor, 'OPERATOR')) {
    return error(`Role ${actor.role} cannot acknowledge alerts`, 403);
  }
  const { id } = await ctx.params;
  const evt = await db.alertEvent.findUnique({ where: { id }, include: { device: true } });
  if (!evt) return error('Alert event not found', 404);
  const updated = await db.alertEvent.update({
    where: { id },
    data: {
      status: 'ACKNOWLEDGED',
      acknowledgedAt: new Date(),
      acknowledgedBy: actor.name,
    },
    include: { device: { select: { id: true, name: true } } },
  });
  await db.auditLog.create({
    data: {
      organizationId: DEMO_ORG_ID,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'alert.acknowledge',
      targetType: 'ALERT',
      targetId: id,
      targetName: evt.ruleName,
    },
  });
  return ok(toAlertEventDTO(updated));
}
