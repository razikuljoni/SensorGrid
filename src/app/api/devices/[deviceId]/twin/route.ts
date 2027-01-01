import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error } from '@/lib/api';
import { resolveActor, hasRole, DEVICE_WRITE_MIN_ROLE } from '@/lib/actor';
import { diffDesired, validateDesiredState, type TwinState } from '@/lib/twin';
import { loadDeviceTwin, parseTwinState, toTwinDetailDTO } from '@/lib/twin-server';

export const dynamic = 'force-dynamic';

// GET /api/devices/[deviceId]/twin — desired vs reported, pending delta,
// sync history, and whether the actor's role may edit the twin.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ deviceId: string }> }) {
  const { deviceId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);

  const detail = await toTwinDetailDTO(deviceId, actor, hasRole(actor, DEVICE_WRITE_MIN_ROLE));
  if (!detail) return error('Device not found', 404);
  return ok(detail);
}

// PATCH /api/devices/[deviceId]/twin — save a new desired state (full
// replace, so removed keys really go away) without dispatching a command.
// The delta stays pending until POST .../twin/apply sends it to the device.
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ deviceId: string }> }) {
  const { deviceId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  if (!hasRole(actor, DEVICE_WRITE_MIN_ROLE)) {
    return error(`Role ${actor.role} cannot edit device state`, 403);
  }

  const body = await req.json().catch(() => null);
  const desired = (body?.desired ?? body) as TwinState;
  const problem = validateDesiredState(desired);
  if (problem) return error(problem, 400);

  const loaded = await loadDeviceTwin(deviceId, actor.organizationId);
  if (!loaded) return error('Device not found', 404);

  const previous = parseTwinState(loaded.twin.desired);
  const changes = diffDesired(previous, desired);
  if (changes.length > 0) {
    await db.deviceTwin.update({
      where: { deviceId },
      data: { desired: JSON.stringify(desired), version: { increment: 1 } },
    });
    await db.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorName: actor.name,
        action: 'twin.desired.update',
        targetType: 'DEVICE',
        targetId: deviceId,
        targetName: loaded.device.name,
        metadata: JSON.stringify({ deviceId, changes }),
      },
    });
  }

  return ok(await toTwinDetailDTO(deviceId, actor, true));
}
