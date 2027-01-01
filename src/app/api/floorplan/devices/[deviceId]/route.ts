import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { requireFloorplanActor } from '@/lib/floorplan-route';
import { validatePinInput } from '@/lib/floorplan';

export const dynamic = 'force-dynamic';

// PATCH /api/floorplan/devices/[deviceId] { x, y } — persist a dragged pin
// (percent of the floor canvas). ENGINEER+; device must be in the actor's
// org. Audited as floorplan.pin_move.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ deviceId: string }> }) {
  const guard = await requireFloorplanActor(true);
  if ('response' in guard) return guard.response;
  const { actor } = guard;
  const { deviceId } = await ctx.params;

  const body = await req.json().catch(() => null);
  const validated = validatePinInput(body);
  if ('error' in validated) return error(validated.error);
  const { x, y } = validated.point;

  const device = await db.device.findFirst({
    where: { id: deviceId, organizationId: actor.organizationId },
    select: { id: true, name: true, floorplanX: true, floorplanY: true },
  });
  if (!device) return error('Device not found in this organization', 404);

  const updated = await db.device.update({
    where: { id: device.id },
    data: { floorplanX: x, floorplanY: y },
    select: { id: true, name: true, floorplanX: true, floorplanY: true },
  });
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action: 'floorplan.pin_move',
      targetType: 'DEVICE',
      targetId: device.id,
      targetName: device.name,
      metadata: JSON.stringify({
        from: { x: device.floorplanX, y: device.floorplanY },
        to: { x, y },
      }),
    },
  });
  return ok({ device: updated });
}
