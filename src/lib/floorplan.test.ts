import { describe, it, expect } from 'vitest';
import {
  buildLocationTree,
  canEditFloorplan,
  canViewFloorplan,
  clampPercent,
  compareFloorNames,
  countPins,
  fallbackPinPosition,
  fallbackRoomRects,
  floorplanImageUrlFromMetadata,
  floorplanRectFromMetadata,
  formatReading,
  pinBucket,
  pinChipLabel,
  primaryReading,
  validateFloorplanImageUrl,
  validatePinInput,
} from './floorplan';

describe('floorplan RBAC', () => {
  it('lets every member view, ENGINEER+ edit', () => {
    for (const role of ['OWNER', 'ADMIN', 'ENGINEER', 'OPERATOR', 'VIEWER'] as const) {
      expect(canViewFloorplan(role)).toBe(true);
    }
    expect(canEditFloorplan('OWNER')).toBe(true);
    expect(canEditFloorplan('ADMIN')).toBe(true);
    expect(canEditFloorplan('ENGINEER')).toBe(true);
    expect(canEditFloorplan('OPERATOR')).toBe(false);
    expect(canEditFloorplan('VIEWER')).toBe(false);
  });
});

describe('validatePinInput', () => {
  it('accepts and rounds in-range coordinates', () => {
    expect(validatePinInput({ x: 12.345, y: 0 })).toEqual({ point: { x: 12.35, y: 0 } });
    expect(validatePinInput({ x: 100, y: 100 })).toEqual({ point: { x: 100, y: 100 } });
  });

  it('rejects out-of-range, non-number and missing coordinates', () => {
    expect(validatePinInput({ x: -1, y: 50 })).toHaveProperty('error');
    expect(validatePinInput({ x: 50, y: 100.1 })).toHaveProperty('error');
    expect(validatePinInput({ x: '50', y: 50 })).toHaveProperty('error');
    expect(validatePinInput({ x: Number.NaN, y: 50 })).toHaveProperty('error');
    expect(validatePinInput({})).toHaveProperty('error');
    expect(validatePinInput(null)).toHaveProperty('error');
  });

  it('clamps percents for drag maths', () => {
    expect(clampPercent(-5)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(42)).toBe(42);
  });
});

describe('validateFloorplanImageUrl', () => {
  it('accepts https and clears on empty/null', () => {
    expect(validateFloorplanImageUrl('https://example.com/plan.png')).toEqual({
      imageUrl: 'https://example.com/plan.png',
    });
    expect(validateFloorplanImageUrl('')).toEqual({ imageUrl: null });
    expect(validateFloorplanImageUrl(null)).toEqual({ imageUrl: null });
    expect(validateFloorplanImageUrl(undefined)).toEqual({ imageUrl: null });
  });

  it('allows http only for localhost', () => {
    expect(validateFloorplanImageUrl('http://localhost:3000/plan.png')).toHaveProperty('imageUrl');
    expect(validateFloorplanImageUrl('http://example.com/plan.png')).toHaveProperty('error');
  });

  it('rejects data:, javascript: and junk', () => {
    expect(validateFloorplanImageUrl('data:image/png;base64,AAAA')).toHaveProperty('error');
    expect(validateFloorplanImageUrl('javascript:alert(1)')).toHaveProperty('error');
    expect(validateFloorplanImageUrl('not a url')).toHaveProperty('error');
    expect(validateFloorplanImageUrl(42)).toHaveProperty('error');
  });

  it('reads stored metadata defensively', () => {
    expect(floorplanImageUrlFromMetadata({ floorplanImageUrl: 'https://x.dev/a.png' })).toBe(
      'https://x.dev/a.png'
    );
    expect(floorplanImageUrlFromMetadata({ floorplanImageUrl: 'javascript:x' })).toBeNull();
    expect(floorplanImageUrlFromMetadata({})).toBeNull();
    expect(floorplanImageUrlFromMetadata(null)).toBeNull();
  });
});

describe('room rectangles', () => {
  it('parses a stored rect and rejects out-of-canvas junk', () => {
    expect(floorplanRectFromMetadata({ floorplanRect: { x: 3, y: 4, w: 30, h: 44 } })).toEqual({
      x: 3,
      y: 4,
      w: 30,
      h: 44,
    });
    expect(floorplanRectFromMetadata({ floorplanRect: { x: 90, y: 4, w: 30, h: 44 } })).toBeNull();
    expect(floorplanRectFromMetadata({ floorplanRect: { x: 3, y: 4, w: 0, h: 44 } })).toBeNull();
    expect(floorplanRectFromMetadata({ floorplanRect: 'nope' })).toBeNull();
    expect(floorplanRectFromMetadata(null)).toBeNull();
  });

  it('fallback grid stays inside the canvas without overlaps', () => {
    for (const count of [1, 2, 3, 5, 6, 9]) {
      const rects = fallbackRoomRects(count);
      expect(rects).toHaveLength(count);
      for (const r of rects) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(100.01);
        expect(r.y + r.h).toBeLessThanOrEqual(100.01);
      }
    }
    expect(fallbackRoomRects(0)).toEqual([]);
  });

  it('fallback pins land inside their room and spread out', () => {
    const rect = { x: 3, y: 4, w: 30, h: 44 };
    const points = [0, 1, 2, 3].map((i) => fallbackPinPosition(rect, i, 4));
    for (const p of points) {
      expect(p.x).toBeGreaterThan(rect.x);
      expect(p.x).toBeLessThan(rect.x + rect.w);
      expect(p.y).toBeGreaterThan(rect.y);
      expect(p.y).toBeLessThan(rect.y + rect.h);
    }
    expect(new Set(points.map((p) => `${p.x},${p.y}`)).size).toBe(4);
    expect(fallbackPinPosition(rect, 0, 1)).toEqual({ x: 18, y: 26 });
  });
});

describe('pin status + counts', () => {
  it('buckets statuses', () => {
    expect(pinBucket('ONLINE')).toBe('online');
    expect(pinBucket('WARNING')).toBe('warning');
    expect(pinBucket('CRITICAL')).toBe('critical');
    expect(pinBucket('OFFLINE')).toBe('offline');
    expect(pinBucket('SLEEPING')).toBe('other');
  });

  it('counts a seeded-fleet-shaped mix', () => {
    expect(
      countPins([
        'ONLINE',
        'ONLINE',
        'ONLINE',
        'ONLINE',
        'ONLINE',
        'WARNING',
        'CRITICAL',
        'OFFLINE',
      ])
    ).toEqual({ online: 5, warning: 1, critical: 1, offline: 1, other: 0 });
  });
});

describe('readings', () => {
  const reading = (sensorKey: string, value: number, unit = '') => ({
    sensorKey,
    label: sensorKey,
    unit,
    value,
  });

  it('prefers distinctive sensors for the chip', () => {
    expect(
      primaryReading([reading('temperature', 25, '°C'), reading('co2', 713, 'ppm')])?.sensorKey
    ).toBe('co2');
    expect(
      primaryReading([reading('humidity', 50, '%'), reading('soil', 31, '%')])?.sensorKey
    ).toBe('soil');
    expect(
      primaryReading([reading('voltage', 230, 'V'), reading('power', 171.6, 'W')])?.sensorKey
    ).toBe('power');
    expect(primaryReading([])).toBeNull();
  });

  it('formats readings like the design chips', () => {
    expect(formatReading(reading('temperature', 28.24, '°C'))).toBe('28.2°C');
    expect(formatReading(reading('humidity', 41.4, '%'))).toBe('41%');
    expect(formatReading(reading('co2', 713.2, 'ppm'))).toBe('CO₂ 713 ppm');
    expect(formatReading(reading('soil', 31.4, '%'))).toBe('soil 31%');
    expect(formatReading(reading('power', 171.64, 'W'))).toBe('171.6W');
    expect(formatReading(reading('light', 350.6, 'lux'))).toBe('351 lux');
  });

  it('chip shows status for critical/offline, reading otherwise', () => {
    expect(pinChipLabel('Server Room Gateway', 'CRITICAL', reading('temperature', 67, '°C'))).toBe(
      'Server Room Gateway · Critical'
    );
    expect(pinChipLabel('Garage Door Controller', 'OFFLINE', null)).toBe(
      'Garage Door Controller · Offline'
    );
    expect(pinChipLabel('Bedroom Sensor Hub', 'ONLINE', reading('temperature', 28.2, '°C'))).toBe(
      'Bedroom Sensor Hub · 28.2°C'
    );
    expect(pinChipLabel('Presence', 'ONLINE', null)).toBe('Presence');
  });
});

describe('buildLocationTree', () => {
  const locations = [
    { id: 'site', name: 'SensorGrid HQ', type: 'SITE', parentId: null },
    { id: 'ground', name: 'Ground Floor', type: 'FLOOR', parentId: 'site' },
    { id: 'living', name: 'Living Room', type: 'ROOM', parentId: 'ground' },
    { id: 'garage', name: 'Garage', type: 'ROOM', parentId: 'ground' },
    { id: 'first', name: 'First Floor', type: 'FLOOR', parentId: 'site' },
    { id: 'bedroom', name: 'Bedroom', type: 'ROOM', parentId: 'first' },
    { id: 'orphan', name: 'Shed', type: 'ZONE', parentId: 'missing' },
  ];
  const devices = [
    { locationId: 'living', status: 'ONLINE' as const },
    { locationId: 'living', status: 'ONLINE' as const },
    { locationId: 'garage', status: 'OFFLINE' as const },
    { locationId: 'bedroom', status: 'ONLINE' as const },
    { locationId: null, status: 'ONLINE' as const },
  ];

  it('nests, rolls counts up and surfaces orphans at the root', () => {
    const tree = buildLocationTree(locations, devices);
    expect(tree.map((n) => n.location.id)).toEqual(['site', 'orphan']);
    const site = tree[0];
    expect(site.totalDeviceCount).toBe(4);
    expect(site.offlineCount).toBe(1);
    expect(site.children.map((c) => c.location.id)).toEqual(['ground', 'first']);
    const ground = site.children.find((c) => c.location.id === 'ground');
    expect(ground?.totalDeviceCount).toBe(3);
    expect(ground?.offlineCount).toBe(1);
    const living = ground?.children.find((c) => c.location.id === 'living');
    expect(living?.deviceCount).toBe(2);
  });
});

describe('compareFloorNames', () => {
  it('orders ground before first, unknown floors alphabetically after', () => {
    const names = ['First Floor', 'Roof', 'Ground Floor', 'Basement', 'Second Floor'];
    expect([...names].sort(compareFloorNames)).toEqual([
      'Basement',
      'Ground Floor',
      'First Floor',
      'Second Floor',
      'Roof',
    ]);
  });
});
