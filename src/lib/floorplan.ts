import type { DeviceStatus, OrgRole } from '@/lib/types';
import { roleAtLeast } from '@/lib/roles';

// ─── Floorplan: pure helpers ─────────────────────────────────────────────────
// Client-safe (no db, no node imports): the Floorplan screen and the API
// share coordinate validation, room-layout fallbacks, pin status buckets,
// reading formatting and the RBAC rule, so the UI can never offer an edit
// the server would reject.
//
// Coordinates are percentages of the floor canvas (0-100 on both axes), so a
// pin keeps its place at any canvas size. Room rectangles use the same
// space and live in Location.metadata.floorplanRect; a floor background
// image URL lives in Location.metadata.floorplanImageUrl (URL only — no
// blob storage is configured, so there is no file upload to pretend about).

export interface FloorplanRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloorplanPoint {
  x: number;
  y: number;
}

// ─── RBAC ────────────────────────────────────────────────────────────────────
// Viewing the floorplan is open to every member (VIEWER is read-only
// dashboards). Moving pins or changing the background image changes shared
// workspace state, so it requires ENGINEER — the same bar as device-state
// writes (DEVICE_WRITE_MIN_ROLE) and scheduling reports.

export const FLOORPLAN_EDIT_MIN_ROLE: OrgRole = 'ENGINEER';

export function canViewFloorplan(role: OrgRole): boolean {
  return roleAtLeast(role, 'VIEWER');
}

export function canEditFloorplan(role: OrgRole): boolean {
  return roleAtLeast(role, FLOORPLAN_EDIT_MIN_ROLE);
}

// ─── Coordinates ─────────────────────────────────────────────────────────────

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** Round to 2 decimals — plenty for a % coordinate, keeps rows tidy. */
export function roundPercent(value: number): number {
  return Math.round(clampPercent(value) * 100) / 100;
}

export type PinInputResult = { point: FloorplanPoint } | { error: string };

/** Validate a PATCH pin body: { x, y } as finite numbers in 0-100. */
export function validatePinInput(body: unknown): PinInputResult {
  if (!body || typeof body !== 'object') return { error: 'Expected { x, y }' };
  const { x, y } = body as Record<string, unknown>;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return { error: 'x and y must be numbers' };
  }
  if (x < 0 || x > 100 || y < 0 || y > 100) {
    return { error: 'x and y must be between 0 and 100 (percent of the floor canvas)' };
  }
  return { point: { x: roundPercent(x), y: roundPercent(y) } };
}

// ─── Background image URL ────────────────────────────────────────────────────
// Stored in Location.metadata.floorplanImageUrl. HTTPS only (http allowed
// for localhost in development); data:/javascript: and friends are rejected
// so the field can never become an inline-blob or script vector. Empty or
// null clears the image.

export type ImageUrlResult = { imageUrl: string | null } | { error: string };

export function validateFloorplanImageUrl(value: unknown): ImageUrlResult {
  if (value === null || value === undefined) return { imageUrl: null };
  if (typeof value !== 'string') return { error: 'imageUrl must be a string or null' };
  const trimmed = value.trim();
  if (trimmed === '') return { imageUrl: null };
  if (trimmed.length > 2048) return { error: 'imageUrl is too long (max 2048 characters)' };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { error: 'imageUrl must be a valid URL' };
  }
  const isLocalhost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalhost)) {
    return { error: 'imageUrl must be an https:// URL (http is allowed for localhost only)' };
  }
  return { imageUrl: url.toString() };
}

/** Read a stored image URL back out of Location.metadata, ignoring junk. */
export function floorplanImageUrlFromMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const raw = (metadata as Record<string, unknown>).floorplanImageUrl;
  const result = validateFloorplanImageUrl(raw);
  return 'imageUrl' in result ? result.imageUrl : null;
}

// ─── Room rectangles ─────────────────────────────────────────────────────────

/** Read a stored room rectangle out of Location.metadata, ignoring junk. */
export function floorplanRectFromMetadata(metadata: unknown): FloorplanRect | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const raw = (metadata as Record<string, unknown>).floorplanRect;
  if (!raw || typeof raw !== 'object') return null;
  const { x, y, w, h } = raw as Record<string, unknown>;
  if ([x, y, w, h].some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const rect = { x: x as number, y: y as number, w: w as number, h: h as number };
  if (rect.x < 0 || rect.y < 0 || rect.w <= 0 || rect.h <= 0) return null;
  if (rect.x + rect.w > 100.01 || rect.y + rect.h > 100.01) return null;
  return rect;
}

/**
 * Deterministic grid layout for rooms without a stored rectangle, so a
 * floor created outside the seed still renders as a sensible plan instead
 * of stacked boxes. Padding 3%, gap 2% between rooms.
 */
export function fallbackRoomRects(count: number): FloorplanRect[] {
  if (count <= 0) return [];
  const cols = count <= 2 ? count : Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const pad = 3;
  const gap = 2;
  const w = (100 - pad * 2 - gap * (cols - 1)) / cols;
  const h = (100 - pad * 2 - gap * (rows - 1)) / rows;
  return Array.from({ length: count }, (_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      x: roundPercent(pad + col * (w + gap)),
      y: roundPercent(pad + row * (h + gap)),
      w: roundPercent(w),
      h: roundPercent(h),
    };
  });
}

/**
 * Where an unplaced pin (floorplanX/Y null) sits: spread inside its room so
 * several unplaced devices in one room do not stack on one point.
 */
export function fallbackPinPosition(
  rect: FloorplanRect,
  indexInRoom: number,
  countInRoom: number
): FloorplanPoint {
  const count = Math.max(1, countInRoom);
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const col = indexInRoom % cols;
  const row = Math.floor(indexInRoom / cols);
  return {
    x: roundPercent(rect.x + ((col + 1) / (cols + 1)) * rect.w),
    y: roundPercent(rect.y + ((row + 1) / (rows + 1)) * rect.h),
  };
}

// ─── Pin status ──────────────────────────────────────────────────────────────

export type PinBucket = 'online' | 'warning' | 'critical' | 'offline' | 'other';

export function pinBucket(status: DeviceStatus): PinBucket {
  switch (status) {
    case 'ONLINE':
      return 'online';
    case 'WARNING':
      return 'warning';
    case 'CRITICAL':
      return 'critical';
    case 'OFFLINE':
      return 'offline';
    default:
      return 'other'; // SLEEPING / MAINTENANCE / UNKNOWN
  }
}

export interface PinCounts {
  online: number;
  warning: number;
  critical: number;
  offline: number;
  other: number;
}

export function countPins(statuses: DeviceStatus[]): PinCounts {
  const counts: PinCounts = { online: 0, warning: 0, critical: 0, offline: 0, other: 0 };
  for (const status of statuses) counts[pinBucket(status)] += 1;
  return counts;
}

// ─── Live readings ───────────────────────────────────────────────────────────

export interface FloorplanReadingLike {
  sensorKey: string;
  label: string;
  unit: string;
  value: number;
}

/**
 * The one reading a pin chip shows. Distinctive sensors win (soil, CO₂,
 * power) over the temperature every device reports; a critical/offline
 * device shows its status instead — that is the thing to act on.
 */
const PRIMARY_READING_PRIORITY = [
  'soil',
  'co2',
  'power',
  'temperature',
  'humidity',
  'light',
  'pressure',
  'voltage',
  'current',
];

export function primaryReading<T extends FloorplanReadingLike>(readings: T[]): T | null {
  if (readings.length === 0) return null;
  for (const key of PRIMARY_READING_PRIORITY) {
    const hit = readings.find((r) => r.sensorKey === key);
    if (hit) return hit;
  }
  return readings[0];
}

export function formatReading(reading: FloorplanReadingLike): string {
  const { sensorKey, unit, value } = reading;
  if (sensorKey === 'co2') return `CO₂ ${Math.round(value)} ppm`;
  if (sensorKey === 'soil') return `soil ${Math.round(value)}%`;
  if (unit === '°C') return `${value.toFixed(1)}°C`;
  if (unit === '%') return `${Math.round(value)}%`;
  if (unit === 'W') return `${value.toFixed(1)}W`;
  if (unit === 'V' || unit === 'A') return `${value.toFixed(1)}${unit}`;
  if (unit === 'lux' || unit === 'hPa' || unit === 'ppm') return `${Math.round(value)} ${unit}`;
  return unit ? `${value} ${unit}` : `${value}`;
}

/** Chip text next to a pin: "Kitchen Raspberry Pi · CO₂ 713 ppm". */
export function pinChipLabel(
  deviceName: string,
  status: DeviceStatus,
  reading: FloorplanReadingLike | null
): string {
  if (status === 'CRITICAL') return `${deviceName} · Critical`;
  if (status === 'OFFLINE') return `${deviceName} · Offline`;
  if (reading) return `${deviceName} · ${formatReading(reading)}`;
  return deviceName;
}

/**
 * Floor tab/tree order: ground/basement first, then first, second, …
 * alphabetical after that. Plain A-Z would put "First Floor" before
 * "Ground Floor", which reads wrong in a building.
 */
const FLOOR_ORDER_WORDS = [
  'basement',
  'ground',
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
];

export function compareFloorNames(a: string, b: string): number {
  const rank = (name: string) => {
    const lower = name.toLowerCase();
    const idx = FLOOR_ORDER_WORDS.findIndex((word) => lower.includes(word));
    return idx === -1 ? FLOOR_ORDER_WORDS.length : idx;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}

// ─── Location tree ───────────────────────────────────────────────────────────

export interface LocationNodeLike {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
}

export interface LocationTreeNode<T extends LocationNodeLike> {
  location: T;
  /** Devices directly in this location. */
  deviceCount: number;
  /** Devices in this location and all descendants. */
  totalDeviceCount: number;
  /** Offline devices in this location and all descendants. */
  offlineCount: number;
  children: LocationTreeNode<T>[];
}

/**
 * Nest locations by parentId with device counts rolled up. Orphans (parent
 * missing) surface at the root rather than disappearing; cycles are broken
 * by ignoring a parent link that would revisit an ancestor.
 */
export function buildLocationTree<T extends LocationNodeLike>(
  locations: T[],
  devices: Array<{ locationId: string | null; status: DeviceStatus }>
): LocationTreeNode<T>[] {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const direct = new Map<string, { count: number; offline: number }>();
  for (const device of devices) {
    if (!device.locationId || !byId.has(device.locationId)) continue;
    const entry = direct.get(device.locationId) ?? { count: 0, offline: 0 };
    entry.count += 1;
    if (device.status === 'OFFLINE') entry.offline += 1;
    direct.set(device.locationId, entry);
  }

  const childrenOf = new Map<string | null, T[]>();
  for (const loc of locations) {
    const parentId = loc.parentId && byId.has(loc.parentId) ? loc.parentId : null;
    const list = childrenOf.get(parentId) ?? [];
    list.push(loc);
    childrenOf.set(parentId, list);
  }

  const build = (loc: T, ancestors: Set<string>): LocationTreeNode<T> => {
    const kids = (childrenOf.get(loc.id) ?? [])
      .filter((c) => !ancestors.has(c.id))
      .sort((a, b) =>
        a.type === 'FLOOR' && b.type === 'FLOOR'
          ? compareFloorNames(a.name, b.name)
          : a.name.localeCompare(b.name)
      );
    const childNodes = kids.map((c) => build(c, new Set([...ancestors, loc.id])));
    const own = direct.get(loc.id) ?? { count: 0, offline: 0 };
    return {
      location: loc,
      deviceCount: own.count,
      totalDeviceCount: own.count + childNodes.reduce((sum, c) => sum + c.totalDeviceCount, 0),
      offlineCount: own.offline + childNodes.reduce((sum, c) => sum + c.offlineCount, 0),
      children: childNodes,
    };
  };

  return (childrenOf.get(null) ?? []).map((loc) => build(loc, new Set()));
}
