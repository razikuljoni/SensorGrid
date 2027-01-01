import { db } from '@/lib/db';
import { computeTwinDelta, type TwinState } from '@/lib/twin';
import type { Actor } from '@/lib/actor';
import type { DeviceTwinDetailDTO, TwinHistoryEntryDTO, TwinSyncStatus } from '@/lib/types';

// Server-side twin loading shared by the twin routes. Sync history is derived
// from AuditLog rows written on every desired-state change (twin.* actions),
// joined with the Command each apply dispatched — no extra table needed.

function parseState(json: string | null | undefined): TwinState {
  try {
    const parsed = JSON.parse(json || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function loadDeviceTwin(deviceId: string, organizationId: string) {
  const device = await db.device.findFirst({
    where: { id: deviceId, organizationId },
    include: { twin: true },
  });
  if (!device) return null;
  // Every registered device gets a twin; create one lazily for older rows.
  const twin =
    device.twin ??
    (await db.deviceTwin.create({ data: { deviceId: device.id, desired: '{}', reported: '{}' } }));
  return { device, twin };
}

const COMMAND_STATUS_TO_SYNC: Record<string, TwinSyncStatus> = {
  PENDING: 'PENDING',
  SENT: 'PENDING',
  ACKNOWLEDGED: 'PENDING',
  COMPLETED: 'APPLIED',
  FAILED: 'FAILED',
  TIMEOUT: 'FAILED',
};

async function loadTwinHistory(
  deviceId: string,
  organizationId: string
): Promise<TwinHistoryEntryDTO[]> {
  const audits = await db.auditLog.findMany({
    where: {
      organizationId,
      targetId: deviceId,
      action: { in: ['twin.desired.update', 'twin.apply'] },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  const commandIds = audits
    .map((a) => parseState(a.metadata).commandId)
    .filter((id): id is string => typeof id === 'string');
  const commands = commandIds.length
    ? await db.command.findMany({ where: { id: { in: commandIds } } })
    : [];
  const commandStatus = new Map(commands.map((c) => [c.id, c.status]));

  return audits.map((audit) => {
    const metadata = parseState(audit.metadata);
    const commandId = typeof metadata.commandId === 'string' ? metadata.commandId : null;
    const recorded = typeof metadata.status === 'string' ? metadata.status : null;
    const status: TwinSyncStatus =
      recorded && ['APPLIED', 'PENDING', 'SUPERSEDED', 'FAILED', 'SAVED'].includes(recorded)
        ? (recorded as TwinSyncStatus)
        : commandId && commandStatus.has(commandId)
          ? (COMMAND_STATUS_TO_SYNC[commandStatus.get(commandId)!] ?? 'PENDING')
          : audit.action === 'twin.apply'
            ? 'PENDING'
            : 'SAVED';
    return {
      id: audit.id,
      at: audit.createdAt.toISOString(),
      actorName: audit.actorName,
      changes: Array.isArray(metadata.changes)
        ? (metadata.changes as TwinHistoryEntryDTO['changes'])
        : [],
      status,
      commandId,
    };
  });
}

export async function toTwinDetailDTO(
  deviceId: string,
  actor: Actor,
  canEdit: boolean
): Promise<DeviceTwinDetailDTO | null> {
  const loaded = await loadDeviceTwin(deviceId, actor.organizationId);
  if (!loaded) return null;
  const { twin } = loaded;
  const desired = parseState(twin.desired);
  const reported = parseState(twin.reported);
  const delta = computeTwinDelta(desired, reported);
  return {
    id: twin.id,
    deviceId: twin.deviceId,
    desired,
    reported,
    version: twin.version,
    updatedAt: twin.updatedAt.toISOString(),
    delta,
    pendingCount: delta.length,
    inSync: delta.length === 0,
    history: await loadTwinHistory(deviceId, actor.organizationId),
    role: actor.role,
    canEdit,
  };
}

export { parseState as parseTwinState };
