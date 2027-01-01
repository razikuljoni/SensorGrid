import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { ok, error, toCommandDTO } from '@/lib/api';
import { resolveActor, hasRole, DEVICE_WRITE_MIN_ROLE } from '@/lib/actor';
import {
  computeTwinDelta,
  deltaPayload,
  diffDesired,
  validateDesiredState,
  type TwinState,
} from '@/lib/twin';
import { loadDeviceTwin, parseTwinState, toTwinDetailDTO } from '@/lib/twin-server';
import { executeCommand } from '@/lib/engine';

export const dynamic = 'force-dynamic';

// POST /api/devices/[deviceId]/twin/apply — save the desired state (when the
// body carries one) and dispatch the pending delta as a Command.
// - In sync already: saves only, no command.
// - Device offline: desired state is stored and the delta stays pending —
//   shadow semantics, it applies when the device reconnects.
// - Device reachable: a Command with just the delta payload is dispatched;
//   the engine ack merges it into reported state.
export async function POST(req: NextRequest, ctx: { params: Promise<{ deviceId: string }> }) {
  const { deviceId } = await ctx.params;
  const actor = await resolveActor();
  if (!actor) return error('Not signed in', 401);
  if (!hasRole(actor, DEVICE_WRITE_MIN_ROLE)) {
    return error(`Role ${actor.role} cannot edit device state`, 403);
  }

  const loaded = await loadDeviceTwin(deviceId, actor.organizationId);
  if (!loaded) return error('Device not found', 404);
  const { device, twin } = loaded;

  const body = await req.json().catch(() => null);
  const previousDesired = parseTwinState(twin.desired);
  let desired = previousDesired;
  if (body && typeof body === 'object' && 'desired' in body) {
    const problem = validateDesiredState(body.desired);
    if (problem) return error(problem, 400);
    desired = body.desired as TwinState;
  }
  const changes = diffDesired(previousDesired, desired);
  if (changes.length > 0) {
    await db.deviceTwin.update({
      where: { deviceId },
      data: { desired: JSON.stringify(desired), version: { increment: 1 } },
    });
  }

  const reported = parseTwinState(twin.reported);
  const delta = computeTwinDelta(desired, reported);

  let command: Awaited<ReturnType<typeof executeCommand>> = null;
  let outcome: 'in-sync' | 'pending-offline' | 'command-sent' = 'in-sync';
  if (delta.length > 0) {
    if (device.status === 'OFFLINE') {
      outcome = 'pending-offline';
    } else {
      command = await executeCommand(deviceId, deltaPayload(delta), actor.name);
      if (!command) return error('Failed to dispatch delta command', 500);
      outcome = 'command-sent';
    }
  }

  if (changes.length > 0 || command || outcome === 'pending-offline') {
    // History shows what was asked for: the edited keys, or — when applying
    // a previously saved delta — the pending keys themselves.
    const historyChanges =
      changes.length > 0
        ? changes
        : delta.map((entry) => ({ key: entry.key, from: entry.reported, to: entry.desired }));
    await db.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorName: actor.name,
        action: 'twin.apply',
        targetType: 'DEVICE',
        targetId: deviceId,
        targetName: device.name,
        metadata: JSON.stringify({
          deviceId,
          changes: historyChanges,
          commandId: command?.id ?? null,
          outcome,
        }),
      },
    });
  }

  const detail = await toTwinDetailDTO(deviceId, actor, true);
  return ok({
    ...detail,
    outcome,
    command: command ? toCommandDTO(command) : null,
  });
}
