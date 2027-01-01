import { db } from '@/lib/db';
import type { Actor } from '@/lib/actor';
import { executeCommand } from '@/lib/engine';
import { emitWebhookEvent } from '@/lib/developer-server';
import { computeTwinDelta, deltaPayload, diffDesired } from '@/lib/twin';
import { parseTwinState } from '@/lib/twin-server';
import {
  canApplyScene,
  canEditScenes,
  confirmationFor,
  formatTargetValue,
  groupActionsByDevice,
  isSceneDue,
  isSceneIcon,
  nextSceneRun,
  scheduleLabel,
  scheduledInstantToday,
  sceneDeviceCount,
  type SceneActionInput,
  type SceneInput,
  type SceneTargetValue,
} from '@/lib/scenes';
import type {
  DeviceStatus,
  SceneApplyDeviceResultDTO,
  SceneApplyResponseDTO,
  SceneDTO,
  ScenesResponseDTO,
} from '@/lib/types';

// ─── Scenes: server engine ───────────────────────────────────────────────────
// Applying a scene merges each action into its device's twin desired state
// and dispatches one Command per device carrying only the pending delta
// (same shadow semantics as twin apply): reachable devices confirm via
// reported state when the command acks, offline devices keep the delta in
// desired state until they reconnect. Confirmation is always derived from
// reported state at read time — never stored, never assumed.
//
// Scheduled scenes fire through runDueScenes (the /api/scenes/cron endpoint,
// CRON_SECRET bearer, same contract as scheduled reports). There is no
// always-on worker; the screen says so when CRON_SECRET is unset.

const sceneInclude = {
  actions: {
    orderBy: { sortOrder: 'asc' },
    include: { device: { include: { twin: true } } },
  },
} as const;

type SceneRow = Awaited<ReturnType<typeof loadSceneRow>>;
async function loadSceneRow(id: string, organizationId: string) {
  return db.scene.findFirst({ where: { id, organizationId }, include: sceneInclude });
}

function parseValue(json: string): SceneTargetValue {
  try {
    const parsed = JSON.parse(json);
    return parsed === null || ['string', 'number', 'boolean'].includes(typeof parsed)
      ? (parsed as SceneTargetValue)
      : String(parsed);
  } catch {
    return json;
  }
}

export function toSceneDTO(
  scene: NonNullable<SceneRow>,
  timezone: string,
  now = new Date()
): SceneDTO {
  const actions = scene.actions.map((action) => {
    const value = parseValue(action.value);
    const reported = parseTwinState(action.device.twin?.reported);
    return {
      id: action.id,
      deviceId: action.deviceId,
      deviceName: action.device.name,
      deviceStatus: action.device.status as DeviceStatus,
      key: action.key,
      value,
      targetLabel: formatTargetValue(action.key, value),
      confirmation: confirmationFor(value, reported, action.key, action.device.status),
      reportedValue: action.key in reported ? reported[action.key] : null,
    };
  });
  const confirmedCount = actions.filter((a) => a.confirmation === 'reported').length;
  return {
    id: scene.id,
    name: scene.name,
    description: scene.description,
    icon: isSceneIcon(scene.icon) ? scene.icon : 'sparkles',
    enabled: scene.enabled,
    scheduleTime: scene.scheduleTime,
    scheduleLabel: scheduleLabel(scene.scheduleTime),
    nextRunAt:
      scene.enabled && scene.scheduleTime
        ? (nextSceneRun(scene.scheduleTime, timezone, now)?.toISOString() ?? null)
        : null,
    deviceCount: sceneDeviceCount(actions),
    confirmedCount,
    pendingCount: actions.length - confirmedCount,
    lastAppliedAt: scene.lastAppliedAt?.toISOString() ?? null,
    lastAppliedBy: scene.lastAppliedBy,
    applyCount: scene.applyCount,
    actions,
    createdAt: scene.createdAt.toISOString(),
    updatedAt: scene.updatedAt.toISOString(),
  };
}

export async function getScenes(actor: Actor): Promise<ScenesResponseDTO> {
  const organizationId = actor.organizationId;
  const [org, scenes, devices] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    db.scene.findMany({
      where: { organizationId },
      include: sceneInclude,
      orderBy: { createdAt: 'asc' },
    }),
    db.device.findMany({
      where: { organizationId },
      include: { twin: true, location: { select: { name: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);
  const dtos = scenes.map((scene) => toSceneDTO(scene, org.timezone));
  const lastRun = dtos
    .filter((s) => s.lastAppliedAt)
    .sort((a, b) => (b.lastAppliedAt ?? '').localeCompare(a.lastAppliedAt ?? ''))[0];
  return {
    organization: { id: org.id, name: org.name, slug: org.slug },
    actor: {
      userId: actor.userId,
      role: actor.role,
      canApply: canApplyScene(actor.role),
      canEdit: canEditScenes(actor.role),
    },
    timezone: org.timezone,
    cronConfigured: Boolean(process.env.CRON_SECRET),
    scenes: dtos,
    devices: devices.map((device) => ({
      id: device.id,
      name: device.name,
      status: device.status as DeviceStatus,
      locationName: device.location?.name ?? null,
      desired: parseTwinState(device.twin?.desired),
      reported: parseTwinState(device.twin?.reported),
    })),
    lastRun: lastRun?.lastAppliedAt ? { sceneName: lastRun.name, at: lastRun.lastAppliedAt } : null,
  };
}

// ─── Create / edit / delete ──────────────────────────────────────────────────

async function assertDevicesInOrg(
  organizationId: string,
  actions: SceneActionInput[]
): Promise<string | null> {
  const ids = [...new Set(actions.map((a) => a.deviceId))];
  const found = await db.device.count({ where: { organizationId, id: { in: ids } } });
  return found === ids.length ? null : 'One or more action devices do not exist in this workspace';
}

/**
 * When a scene is created (or its schedule time changes) after today's
 * instant has already passed, stamp lastScheduledAt so cron does not fire
 * it immediately as a "catch-up" the user never asked for. It runs from
 * tomorrow's instant.
 */
function scheduleStamp(
  input: Pick<SceneInput, 'enabled' | 'scheduleTime'>,
  timezone: string,
  now: Date
): Date | null {
  if (!input.enabled || !input.scheduleTime) return null;
  return scheduledInstantToday(input.scheduleTime, timezone, now).getTime() <= now.getTime()
    ? now
    : null;
}

export async function createScene(
  actor: Actor,
  input: SceneInput
): Promise<{ scene: SceneDTO } | { error: string; status: number }> {
  const deviceError = await assertDevicesInOrg(actor.organizationId, input.actions);
  if (deviceError) return { error: deviceError, status: 400 };
  const org = await db.organization.findUniqueOrThrow({
    where: { id: actor.organizationId },
    select: { timezone: true },
  });
  const clash = await db.scene.findFirst({
    where: { organizationId: actor.organizationId, name: input.name },
    select: { id: true },
  });
  if (clash) return { error: `A scene named "${input.name}" already exists`, status: 409 };

  const scene = await db.scene.create({
    data: {
      organizationId: actor.organizationId,
      createdById: actor.userId,
      name: input.name,
      description: input.description,
      icon: input.icon,
      enabled: input.enabled,
      scheduleTime: input.scheduleTime,
      lastScheduledAt: scheduleStamp(input, org.timezone, new Date()),
      actions: {
        create: input.actions.map((action, i) => ({
          deviceId: action.deviceId,
          key: action.key,
          value: JSON.stringify(action.value),
          sortOrder: i,
        })),
      },
    },
    include: sceneInclude,
  });
  await auditScene(actor, 'scene.create', scene.id, scene.name, {
    actionCount: input.actions.length,
    scheduleTime: input.scheduleTime,
  });
  return { scene: toSceneDTO(scene, org.timezone) };
}

export async function updateScene(
  actor: Actor,
  sceneId: string,
  input: SceneInput
): Promise<{ scene: SceneDTO } | { error: string; status: number }> {
  const existing = await loadSceneRow(sceneId, actor.organizationId);
  if (!existing) return { error: 'Scene not found', status: 404 };
  const deviceError = await assertDevicesInOrg(actor.organizationId, input.actions);
  if (deviceError) return { error: deviceError, status: 400 };
  const org = await db.organization.findUniqueOrThrow({
    where: { id: actor.organizationId },
    select: { timezone: true },
  });
  const clash = await db.scene.findFirst({
    where: { organizationId: actor.organizationId, name: input.name, id: { not: sceneId } },
    select: { id: true },
  });
  if (clash) return { error: `A scene named "${input.name}" already exists`, status: 409 };

  const scheduleChanged = existing.scheduleTime !== input.scheduleTime;
  const scene = await db.$transaction(async (tx) => {
    await tx.sceneAction.deleteMany({ where: { sceneId } });
    return tx.scene.update({
      where: { id: sceneId },
      data: {
        name: input.name,
        description: input.description,
        icon: input.icon,
        enabled: input.enabled,
        scheduleTime: input.scheduleTime,
        ...(scheduleChanged
          ? { lastScheduledAt: scheduleStamp(input, org.timezone, new Date()) }
          : {}),
        actions: {
          create: input.actions.map((action, i) => ({
            deviceId: action.deviceId,
            key: action.key,
            value: JSON.stringify(action.value),
            sortOrder: i,
          })),
        },
      },
      include: sceneInclude,
    });
  });
  await auditScene(actor, 'scene.update', scene.id, scene.name, {
    actionCount: input.actions.length,
    scheduleTime: input.scheduleTime,
    enabled: input.enabled,
  });
  return { scene: toSceneDTO(scene, org.timezone) };
}

/** Toggle = arm/disarm the schedule. Manual apply stays available either way. */
export async function setSceneEnabled(
  actor: Actor,
  sceneId: string,
  enabled: boolean
): Promise<{ scene: SceneDTO } | { error: string; status: number }> {
  const existing = await loadSceneRow(sceneId, actor.organizationId);
  if (!existing) return { error: 'Scene not found', status: 404 };
  const org = await db.organization.findUniqueOrThrow({
    where: { id: actor.organizationId },
    select: { timezone: true },
  });
  const scene = await db.scene.update({
    where: { id: sceneId },
    data: {
      enabled,
      // Arming after today's instant must not fire an immediate catch-up.
      ...(enabled && !existing.enabled
        ? {
            lastScheduledAt:
              scheduleStamp(
                { enabled, scheduleTime: existing.scheduleTime },
                org.timezone,
                new Date()
              ) ?? existing.lastScheduledAt,
          }
        : {}),
    },
    include: sceneInclude,
  });
  await auditScene(actor, enabled ? 'scene.enable' : 'scene.disable', scene.id, scene.name, {});
  return { scene: toSceneDTO(scene, org.timezone) };
}

export async function deleteScene(
  actor: Actor,
  sceneId: string
): Promise<{ ok: true } | { error: string; status: number }> {
  const existing = await loadSceneRow(sceneId, actor.organizationId);
  if (!existing) return { error: 'Scene not found', status: 404 };
  await db.scene.delete({ where: { id: sceneId } });
  await auditScene(actor, 'scene.delete', sceneId, existing.name, {
    actionCount: existing.actions.length,
  });
  return { ok: true };
}

async function auditScene(
  actor: Pick<Actor, 'organizationId' | 'userId' | 'name'>,
  action: string,
  sceneId: string,
  sceneName: string,
  metadata: Record<string, unknown>
) {
  await db.auditLog.create({
    data: {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      actorName: actor.name,
      action,
      targetType: 'SCENE',
      targetId: sceneId,
      targetName: sceneName,
      metadata: JSON.stringify(metadata),
    },
  });
}

// ─── Apply ───────────────────────────────────────────────────────────────────

export type SceneApplySource = 'manual' | 'scheduled' | 'automation';

export async function applyScene(
  sceneId: string,
  organizationId: string,
  opts: { actorId: string | null; actorName: string; source: SceneApplySource }
): Promise<SceneApplyResponseDTO | null> {
  const scene = await loadSceneRow(sceneId, organizationId);
  if (!scene) return null;
  const org = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { timezone: true },
  });

  const grouped = groupActionsByDevice(
    scene.actions.map((a) => ({ deviceId: a.deviceId, key: a.key, value: parseValue(a.value) }))
  );
  const deviceById = new Map(scene.actions.map((a) => [a.deviceId, a.device]));
  const results: SceneApplyDeviceResultDTO[] = [];

  for (const [deviceId, patch] of grouped) {
    const device = deviceById.get(deviceId)!;
    const twin =
      device.twin ??
      (await db.deviceTwin.create({ data: { deviceId, desired: '{}', reported: '{}' } }));
    const previousDesired = parseTwinState(twin.desired);
    const desired = { ...previousDesired, ...patch };
    if (diffDesired(previousDesired, desired).length > 0) {
      await db.deviceTwin.update({
        where: { deviceId },
        data: { desired: JSON.stringify(desired), version: { increment: 1 } },
      });
    }
    const reported = parseTwinState(twin.reported);
    const delta = computeTwinDelta(desired, reported).filter((entry) => entry.key in patch);

    let outcome: SceneApplyDeviceResultDTO['outcome'] = 'in-sync';
    let commandId: string | null = null;
    if (delta.length > 0) {
      if (device.status === 'OFFLINE') {
        // Shadow semantics: desired state is stored, delta applies on reconnect.
        outcome = 'pending-offline';
      } else {
        const command = await executeCommand(
          deviceId,
          deltaPayload(delta),
          `Scene · ${scene.name}`
        );
        if (command) {
          outcome = 'command-sent';
          commandId = command.id;
        } else {
          outcome = 'pending-offline';
        }
      }
    }
    results.push({
      deviceId,
      deviceName: device.name,
      outcome,
      commandId,
      keys: Object.keys(patch),
    });
  }

  const now = new Date();
  await db.scene.update({
    where: { id: sceneId },
    data: {
      lastAppliedAt: now,
      lastAppliedBy: opts.actorName,
      applyCount: { increment: 1 },
      ...(opts.source === 'scheduled' ? { lastScheduledAt: now } : {}),
    },
  });
  await db.auditLog.create({
    data: {
      organizationId,
      actorId: opts.actorId,
      actorName: opts.actorName,
      action: 'scene.apply',
      targetType: 'SCENE',
      targetId: sceneId,
      targetName: scene.name,
      metadata: JSON.stringify({ source: opts.source, results }),
    },
  });
  if (opts.source === 'scheduled') {
    await db.notification.create({
      data: {
        organizationId,
        category: 'AUTOMATION',
        title: `Scene applied: ${scene.name}`,
        message: `Scheduled scene "${scene.name}" ran at ${scene.scheduleTime} (${org.timezone}). ${results.filter((r) => r.outcome === 'command-sent').length} device command(s) sent, ${results.filter((r) => r.outcome === 'pending-offline').length} pending offline.`,
        metadata: JSON.stringify({ sceneId, source: opts.source }),
      },
    });
  }
  await emitWebhookEvent(organizationId, 'scene.applied', {
    sceneId,
    sceneName: scene.name,
    source: opts.source,
    actorName: opts.actorName,
    results,
  });

  const refreshed = await loadSceneRow(sceneId, organizationId);
  const dto = toSceneDTO(refreshed!, org.timezone);
  return {
    scene: dto,
    source: opts.source,
    results,
    confirmedCount: dto.confirmedCount,
    pendingCount: dto.pendingCount,
  };
}

// ─── Scheduled runner (cron) ─────────────────────────────────────────────────

/**
 * Applies every armed scene whose daily instant (org timezone) has passed
 * today and which has not run since that instant. Same-day catch-up only.
 */
export async function runDueScenes(now = new Date()) {
  const scenes = await db.scene.findMany({
    where: { enabled: true, scheduleTime: { not: null } },
    include: { organization: { select: { timezone: true } } },
  });
  const applied: Array<{ sceneId: string; sceneName: string; pendingCount: number }> = [];
  for (const scene of scenes) {
    if (!isSceneDue(scene, scene.organization.timezone, now)) continue;
    const result = await applyScene(scene.id, scene.organizationId, {
      actorId: null,
      actorName: 'Scene schedule',
      source: 'scheduled',
    });
    if (result) {
      applied.push({
        sceneId: scene.id,
        sceneName: scene.name,
        pendingCount: result.pendingCount,
      });
    }
  }
  return { checked: scenes.length, applied };
}
