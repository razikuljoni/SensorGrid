import { db } from '@/lib/db';
import {
  buildLocationTree,
  canEditFloorplan,
  compareFloorNames,
  fallbackRoomRects,
  floorplanImageUrlFromMetadata,
  floorplanRectFromMetadata,
  type LocationTreeNode,
} from '@/lib/floorplan';
import type {
  AlertSeverity,
  AlertStatus,
  DeviceHealth,
  DeviceStatus,
  DeviceType,
  FloorplanDeviceDTO,
  FloorplanResponseDTO,
  LocationTreeNodeDTO,
  OrgRole,
} from '@/lib/types';
import type { Actor } from '@/lib/actor';

// ─── Floorplan: server assembly ──────────────────────────────────────────────
// One payload for the screen: floor scopes with room rectangles, every
// device with its persisted pin + latest reading per sensor + newest active
// alert, and the location tree with rolled-up counts. Org always comes from
// the actor, never a client-supplied id.

function safeParse(json: string | null | undefined): Record<string, unknown> {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function getFloorplan(actor: Actor): Promise<FloorplanResponseDTO> {
  const organizationId = actor.organizationId;
  const [org, locations, devices] = await Promise.all([
    db.organization.findUnique({ where: { id: organizationId } }),
    db.location.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
    db.device.findMany({
      where: { organizationId },
      include: { location: { select: { id: true, name: true } }, sensors: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const deviceIds = devices.map((d) => d.id);

  // Latest reading per (device, sensor). distinct + timestamp desc is the
  // Postgres way to get one row per pair without pulling history.
  const latest = deviceIds.length
    ? await db.telemetry.findMany({
        where: { deviceId: { in: deviceIds } },
        orderBy: [{ deviceId: 'asc' }, { sensorKey: 'asc' }, { timestamp: 'desc' }],
        distinct: ['deviceId', 'sensorKey'],
      })
    : [];

  const sensorLabel = new Map<string, { label: string; unit: string }>();
  for (const device of devices) {
    for (const sensor of device.sensors) {
      sensorLabel.set(`${device.id}|${sensor.key}`, { label: sensor.label, unit: sensor.unit });
    }
  }
  const readingsByDevice = new Map<string, FloorplanDeviceDTO['readings']>();
  for (const row of latest) {
    const meta = sensorLabel.get(`${row.deviceId}|${row.sensorKey}`);
    const list = readingsByDevice.get(row.deviceId) ?? [];
    list.push({
      sensorKey: row.sensorKey,
      label: meta?.label ?? row.sensorKey,
      unit: row.unit || meta?.unit || '',
      value: row.value,
      timestamp: row.timestamp.toISOString(),
    });
    readingsByDevice.set(row.deviceId, list);
  }

  // Newest still-active alert per device (for the drawer + Acknowledge).
  const activeAlerts = deviceIds.length
    ? await db.alertEvent.findMany({
        where: {
          organizationId,
          deviceId: { in: deviceIds },
          status: { in: ['TRIGGERED', 'ACKNOWLEDGED'] },
        },
        orderBy: { triggeredAt: 'desc' },
      })
    : [];
  const alertByDevice = new Map<string, (typeof activeAlerts)[number]>();
  for (const alert of activeAlerts) {
    if (alert.deviceId && !alertByDevice.has(alert.deviceId)) {
      alertByDevice.set(alert.deviceId, alert);
    }
  }

  const deviceDTOs: FloorplanDeviceDTO[] = devices.map((d) => {
    const alert = alertByDevice.get(d.id);
    return {
      id: d.id,
      name: d.name,
      type: d.type as DeviceType,
      status: d.status as DeviceStatus,
      health: d.health as DeviceHealth,
      locationId: d.locationId,
      locationName: d.location?.name ?? null,
      battery: d.battery,
      signal: d.signal,
      lastSeen: d.lastSeen?.toISOString() ?? null,
      floorplanX: d.floorplanX,
      floorplanY: d.floorplanY,
      readings: readingsByDevice.get(d.id) ?? [],
      activeAlert: alert
        ? {
            id: alert.id,
            ruleName: alert.ruleName,
            severity: alert.severity as AlertSeverity,
            status: alert.status as AlertStatus,
            message: alert.message,
            triggeredAt: alert.triggeredAt.toISOString(),
          }
        : null,
    };
  });

  // Scopes are FLOOR locations; their ROOM/ZONE children are the canvas
  // rooms. Stored rects win; rooms without one share the fallback grid so
  // a hand-created floor still renders.
  const floors = locations
    .filter((l) => l.type === 'FLOOR')
    .sort((a, b) => compareFloorNames(a.name, b.name));
  const scopes = floors.map((floor) => {
    const rooms = locations.filter(
      (l) => l.parentId === floor.id && (l.type === 'ROOM' || l.type === 'ZONE')
    );
    const stored = rooms.map((room) => floorplanRectFromMetadata(safeParse(room.metadata)));
    const fallback = fallbackRoomRects(rooms.length);
    return {
      id: floor.id,
      name: floor.name,
      imageUrl: floorplanImageUrlFromMetadata(safeParse(floor.metadata)),
      rooms: rooms.map((room, i) => ({
        id: room.id,
        name: room.name,
        type: room.type,
        rect: stored[i] ?? fallback[i],
        hasStoredRect: stored[i] !== null,
      })),
    };
  });

  const tree = buildLocationTree(
    locations.map((l) => ({ id: l.id, name: l.name, type: l.type, parentId: l.parentId })),
    devices.map((d) => ({
      locationId: d.locationId,
      status: d.status as DeviceStatus,
    }))
  );
  const toTreeDTO = (
    node: LocationTreeNode<{ id: string; name: string; type: string; parentId: string | null }>
  ): LocationTreeNodeDTO => ({
    id: node.location.id,
    name: node.location.name,
    type: node.location.type,
    deviceCount: node.deviceCount,
    totalDeviceCount: node.totalDeviceCount,
    offlineCount: node.offlineCount,
    children: node.children.map(toTreeDTO),
  });

  return {
    organization: {
      id: organizationId,
      name: org?.name ?? 'SensorGrid HQ',
      slug: org?.slug ?? '',
    },
    actor: {
      userId: actor.userId,
      role: actor.role as OrgRole,
      canEdit: canEditFloorplan(actor.role),
    },
    scopes,
    devices: deviceDTOs,
    tree: tree.map(toTreeDTO),
  };
}
