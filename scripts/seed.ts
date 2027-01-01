// SensorGrid — Database seed
// Seeds a demo organization, user, locations, devices with sensors, twin state,
// automations, alert rules, and an initial activity log.
// Run with: bun run scripts/seed.ts

import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const ORG_SLUG = 'sensorgrid-hq';
const DEMO_USER_EMAIL = 'operator@sensorgrid.dev';

// Room rectangles are canvas % (Location.metadata.floorplanRect) so the
// Floorplan screen renders this layout on a fresh seed; floors may also
// carry metadata.floorplanImageUrl (none seeded — URL-only, no upload).
const LOCATIONS: Array<{
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  floorplanRect?: { x: number; y: number; w: number; h: number };
}> = [
  { id: 'loc-site', name: 'SensorGrid HQ', type: 'SITE', parentId: null },
  { id: 'loc-ground', name: 'Ground Floor', type: 'FLOOR', parentId: 'loc-site' },
  {
    id: 'loc-living',
    name: 'Living Room',
    type: 'ROOM',
    parentId: 'loc-ground',
    floorplanRect: { x: 3, y: 4, w: 30, h: 44 },
  },
  {
    id: 'loc-kitchen',
    name: 'Kitchen',
    type: 'ROOM',
    parentId: 'loc-ground',
    floorplanRect: { x: 35, y: 4, w: 30, h: 44 },
  },
  {
    id: 'loc-greenhouse',
    name: 'Greenhouse',
    type: 'ZONE',
    parentId: 'loc-ground',
    floorplanRect: { x: 67, y: 4, w: 30, h: 44 },
  },
  {
    id: 'loc-server',
    name: 'Server Room',
    type: 'ROOM',
    parentId: 'loc-ground',
    floorplanRect: { x: 3, y: 52, w: 46, h: 44 },
  },
  {
    id: 'loc-garage',
    name: 'Garage',
    type: 'ROOM',
    parentId: 'loc-ground',
    floorplanRect: { x: 51, y: 52, w: 46, h: 44 },
  },
  { id: 'loc-first', name: 'First Floor', type: 'FLOOR', parentId: 'loc-site' },
  {
    id: 'loc-bedroom',
    name: 'Bedroom',
    type: 'ROOM',
    parentId: 'loc-first',
    floorplanRect: { x: 3, y: 4, w: 46, h: 92 },
  },
  {
    id: 'loc-office',
    name: 'Office',
    type: 'ROOM',
    parentId: 'loc-first',
    floorplanRect: { x: 51, y: 4, w: 46, h: 92 },
  },
];

interface DeviceSeed {
  id: string;
  name: string;
  type: 'ESP32' | 'RPI' | 'ARDUINO' | 'GENERIC' | 'GATEWAY';
  locationId: string;
  status: 'ONLINE' | 'OFFLINE' | 'SLEEPING' | 'WARNING' | 'CRITICAL' | 'MAINTENANCE' | 'UNKNOWN';
  health: 'HEALTHY' | 'DEGRADED' | 'WARNING' | 'CRITICAL' | 'OFFLINE' | 'UNKNOWN';
  firmware: string;
  mac: string;
  battery: number | null;
  signal: number | null;
  tags: string[];
  notes?: string;
  sensors: Array<{
    key: string;
    label: string;
    unit: string;
    dataType: 'number' | 'boolean';
    min?: number;
    max?: number;
  }>;
  /** Pin position, % of the floor canvas (inside the device's room). */
  floorplan: { x: number; y: number };
  twinDesired: Record<string, unknown>;
  twinReported: Record<string, unknown>;
  twinVersion?: number;
  credential: { username: string; clientId: string };
}

const DEVICES: DeviceSeed[] = [
  {
    id: 'dev-living-esp32',
    name: 'Living Room ESP32',
    type: 'ESP32',
    locationId: 'loc-living',
    floorplan: { x: 15, y: 24 },
    status: 'ONLINE',
    health: 'HEALTHY',
    firmware: '1.4.2',
    mac: '24:6F:28:AA:BB:01',
    battery: 87,
    signal: -52,
    tags: ['environment', 'primary'],
    notes: 'Primary indoor environmental sensor.',
    sensors: [
      {
        key: 'temperature',
        label: 'Temperature',
        unit: '°C',
        dataType: 'number',
        min: 10,
        max: 40,
      },
      { key: 'humidity', label: 'Humidity', unit: '%', dataType: 'number', min: 0, max: 100 },
      { key: 'pressure', label: 'Pressure', unit: 'hPa', dataType: 'number', min: 900, max: 1100 },
      { key: 'light', label: 'Light', unit: 'lux', dataType: 'number', min: 0, max: 2000 },
      { key: 'power', label: 'Power', unit: 'W', dataType: 'number', min: 0, max: 500 },
    ],
    twinDesired: { fan: false, led: false, brightness: 60 },
    twinReported: { fan: false, led: false, brightness: 60, temperature: 24.2, power: 9.6 },
    credential: {
      username: 'dev-living-esp32',
      clientId: 'dev-living-esp32',
    },
  },
  {
    id: 'dev-kitchen-rpi',
    name: 'Kitchen Raspberry Pi',
    type: 'RPI',
    locationId: 'loc-kitchen',
    floorplan: { x: 50, y: 26 },
    status: 'ONLINE',
    health: 'HEALTHY',
    firmware: '2.1.0',
    mac: 'B8:27:EB:11:22:33',
    battery: null,
    signal: -41,
    tags: ['environment', 'gateway', 'air-quality'],
    sensors: [
      {
        key: 'temperature',
        label: 'Temperature',
        unit: '°C',
        dataType: 'number',
        min: 10,
        max: 45,
      },
      { key: 'humidity', label: 'Humidity', unit: '%', dataType: 'number', min: 0, max: 100 },
      { key: 'co2', label: 'CO2', unit: 'ppm', dataType: 'number', min: 300, max: 3000 },
      { key: 'power', label: 'Power', unit: 'W', dataType: 'number', min: 0, max: 1000 },
    ],
    twinDesired: { vent: true, threshold: 800 },
    twinReported: { vent: true, threshold: 800, temperature: 25.6, power: 14.8 },
    credential: {
      username: 'dev-kitchen-rpi',
      clientId: 'dev-kitchen-rpi',
    },
  },
  {
    id: 'dev-greenhouse-esp',
    name: 'Greenhouse Monitor',
    type: 'ESP32',
    locationId: 'loc-greenhouse',
    floorplan: { x: 82, y: 26 },
    status: 'WARNING',
    health: 'DEGRADED',
    firmware: '1.3.7',
    mac: '24:6F:28:CC:DD:02',
    battery: 34,
    signal: -78,
    tags: ['environment', 'outdoor', 'agriculture'],
    notes: 'Battery degrading. Schedule replacement.',
    sensors: [
      { key: 'temperature', label: 'Temperature', unit: '°C', dataType: 'number', min: 0, max: 50 },
      { key: 'humidity', label: 'Humidity', unit: '%', dataType: 'number', min: 0, max: 100 },
      { key: 'light', label: 'Light', unit: 'lux', dataType: 'number', min: 0, max: 60000 },
      { key: 'soil', label: 'Soil Moisture', unit: '%', dataType: 'number', min: 0, max: 100 },
    ],
    twinDesired: { pump: false, fan: false },
    twinReported: { pump: false, fan: false, temperature: 28.9 },
    credential: {
      username: 'dev-greenhouse-esp',
      clientId: 'dev-greenhouse-esp',
    },
  },
  {
    id: 'dev-bedroom-esp',
    name: 'Bedroom Sensor Hub',
    type: 'ESP32',
    locationId: 'loc-bedroom',
    floorplan: { x: 26, y: 48 },
    status: 'ONLINE',
    health: 'HEALTHY',
    firmware: '1.4.2',
    mac: '24:6F:28:EE:FF:03',
    battery: 92,
    signal: -61,
    tags: ['environment', 'low-power'],
    sensors: [
      { key: 'temperature', label: 'Temperature', unit: '°C', dataType: 'number', min: 5, max: 40 },
      { key: 'humidity', label: 'Humidity', unit: '%', dataType: 'number', min: 0, max: 100 },
    ],
    twinDesired: { reportIntervalSec: 10, led: 'off', alertThresholdC: 32 },
    twinReported: {
      temperature: 28.2,
      humidity: 69.1,
      reportIntervalSec: 30,
      led: 'on',
      alertThresholdC: 32,
      firmware: '1.4.2',
    },
    twinVersion: 42,
    credential: {
      username: 'dev-bedroom-esp',
      clientId: 'dev-bedroom-esp',
    },
  },
  {
    id: 'dev-office-arduino',
    name: 'Office Power Strip',
    type: 'ARDUINO',
    locationId: 'loc-office',
    floorplan: { x: 74, y: 48 },
    status: 'ONLINE',
    health: 'HEALTHY',
    firmware: '0.9.4',
    mac: '90:A2:DA:01:02:04',
    battery: null,
    signal: -48,
    tags: ['power', 'actuator'],
    sensors: [
      { key: 'voltage', label: 'Voltage', unit: 'V', dataType: 'number', min: 200, max: 250 },
      { key: 'current', label: 'Current', unit: 'A', dataType: 'number', min: 0, max: 30 },
      { key: 'power', label: 'Power', unit: 'W', dataType: 'number', min: 0, max: 5000 },
    ],
    twinDesired: { outlet1: true, outlet2: false, outlet3: true },
    twinReported: { outlet1: true, outlet2: false, outlet3: true, power: 142.3 },
    credential: {
      username: 'dev-office-arduino',
      clientId: 'dev-office-arduino',
    },
  },
  {
    id: 'dev-garage-generic',
    name: 'Garage Door Controller',
    type: 'GENERIC',
    locationId: 'loc-garage',
    floorplan: { x: 74, y: 74 },
    status: 'OFFLINE',
    health: 'OFFLINE',
    firmware: '1.0.0',
    mac: '00:1B:44:11:22:05',
    battery: 12,
    signal: null,
    tags: ['actuator', 'critical-battery'],
    notes: 'Lost connectivity 2 hours ago.',
    sensors: [{ key: 'motion', label: 'Motion', unit: '', dataType: 'boolean', min: 0, max: 1 }],
    twinDesired: { door: 'closed' },
    twinReported: { door: 'open', lastPosition: 'open' },
    credential: {
      username: 'dev-garage-generic',
      clientId: 'dev-garage-generic',
    },
  },
  {
    id: 'dev-server-gateway',
    name: 'Server Room Gateway',
    type: 'GATEWAY',
    locationId: 'loc-server',
    floorplan: { x: 26, y: 74 },
    status: 'CRITICAL',
    health: 'CRITICAL',
    firmware: '3.0.1',
    mac: 'F4:CF:E2:33:44:06',
    battery: null,
    signal: -35,
    tags: ['gateway', 'critical', 'monitoring'],
    notes: 'CPU temperature critical. Investigate cooling.',
    sensors: [
      {
        key: 'temperature',
        label: 'Temperature',
        unit: '°C',
        dataType: 'number',
        min: 10,
        max: 90,
      },
      { key: 'humidity', label: 'Humidity', unit: '%', dataType: 'number', min: 0, max: 100 },
      { key: 'voltage', label: 'Voltage', unit: 'V', dataType: 'number', min: 200, max: 250 },
      { key: 'power', label: 'Power', unit: 'W', dataType: 'number', min: 0, max: 2000 },
    ],
    twinDesired: { alarm: true, cooldown: 'max' },
    twinReported: { alarm: true, cooldown: 'max', temperature: 67.4, power: 36.2 },
    credential: {
      username: 'dev-server-gateway',
      clientId: 'dev-server-gateway',
    },
  },
  {
    id: 'dev-living-presence',
    name: 'Living Room Presence',
    type: 'ESP32',
    locationId: 'loc-living',
    floorplan: { x: 24, y: 38 },
    status: 'ONLINE',
    health: 'HEALTHY',
    firmware: '1.2.0',
    mac: '24:6F:28:99:AA:07',
    battery: 76,
    signal: -58,
    tags: ['motion', 'presence'],
    sensors: [
      { key: 'motion', label: 'Motion', unit: '', dataType: 'boolean', min: 0, max: 1 },
      { key: 'light', label: 'Light', unit: 'lux', dataType: 'number', min: 0, max: 2000 },
    ],
    twinDesired: { sensitivity: 'medium' },
    twinReported: { sensitivity: 'medium', motion: false },
    credential: {
      username: 'dev-living-presence',
      clientId: 'dev-living-presence',
    },
  },
];

async function main() {
  console.log('Seeding SensorGrid database...');

  // Clear existing telemetry (idempotent re-runs)
  await db.telemetry.deleteMany({});
  await db.telemetryAggregate.deleteMany({});
  await db.reportExport.deleteMany({});
  await db.command.deleteMany({});
  await db.alertEvent.deleteMany({});
  await db.notification.deleteMany({});
  await db.auditLog.deleteMany({});
  await db.automationExecution.deleteMany({});

  const org = await db.organization.upsert({
    where: { slug: ORG_SLUG },
    update: { name: 'SensorGrid HQ', plan: 'PRO' },
    create: {
      id: 'org-sensorgrid-hq',
      name: 'SensorGrid HQ',
      slug: ORG_SLUG,
      plan: 'PRO',
      // Energy design tariff: ৳12.50/kWh, Dhaka local days.
      energyTariffPerKwh: 12.5,
      energyCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    },
  });
  // A tariff saved in the UI survives re-seeds; only fill the demo default
  // when none was ever saved (e.g. a database migrated before this field).
  if (org.energyTariffPerKwh === null) {
    await db.organization.update({
      where: { id: org.id },
      data: { energyTariffPerKwh: 12.5, energyCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    });
  }

  const user = await db.user.upsert({
    where: { email: DEMO_USER_EMAIL },
    update: { name: 'SensorGrid Operator', role: 'OWNER' },
    create: {
      id: 'user-sensorgrid',
      email: DEMO_USER_EMAIL,
      name: 'SensorGrid Operator',
      passwordHash: '$argon2id$demo$placeholder',
      role: 'OWNER',
    },
  });

  await db.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: { role: 'OWNER' },
    create: { organizationId: org.id, userId: user.id, role: 'OWNER' },
  });

  // Demo teammates so Members & Roles shows a real roster across roles.
  // Their last-active times come from auth.sign_in audit entries below.
  const DEMO_MEMBERS = [
    { id: 'user-rahim', name: 'Rahim Uddin', email: 'rahim@sensorgrid.demo', role: 'ADMIN' },
    { id: 'user-nusrat', name: 'Nusrat Jahan', email: 'nusrat@sensorgrid.demo', role: 'ENGINEER' },
    { id: 'user-tanvir', name: 'Tanvir Hasan', email: 'tanvir@sensorgrid.demo', role: 'VIEWER' },
  ];
  for (const member of DEMO_MEMBERS) {
    const memberUser = await db.user.upsert({
      where: { email: member.email },
      update: { name: member.name, role: member.role },
      create: { id: member.id, email: member.email, name: member.name, role: member.role },
    });
    await db.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: memberUser.id } },
      update: { role: member.role },
      create: { organizationId: org.id, userId: memberUser.id, role: member.role },
    });
  }

  // One pending invitation (Operator). The token is random per database and
  // kept across re-seeds (update only refreshes expiry), so a copied demo
  // link keeps working; a revoked/accepted invite is not resurrected.
  const inviteExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.invitation.upsert({
    where: { id: 'invite-farhana' },
    update: { expiresAt: inviteExpiry },
    create: {
      id: 'invite-farhana',
      organizationId: org.id,
      email: 'farhana@sensorgrid.demo',
      role: 'OPERATOR',
      token: randomBytes(32).toString('base64url'),
      status: 'PENDING',
      expiresAt: inviteExpiry,
    },
  });

  for (const loc of LOCATIONS) {
    // Merge the seeded room rect into existing metadata so a re-seed lays
    // out the plan without wiping a background image URL set in the UI.
    const existing = await db.location.findUnique({ where: { id: loc.id } });
    let metadata: Record<string, unknown> = {};
    try {
      const parsed = existing ? JSON.parse(existing.metadata) : {};
      if (parsed && typeof parsed === 'object') metadata = parsed;
    } catch {
      metadata = {};
    }
    if (loc.floorplanRect) metadata.floorplanRect = loc.floorplanRect;
    await db.location.upsert({
      where: { id: loc.id },
      update: {
        organizationId: org.id,
        name: loc.name,
        type: loc.type,
        parentId: loc.parentId,
        metadata: JSON.stringify(metadata),
      },
      create: {
        id: loc.id,
        organizationId: org.id,
        name: loc.name,
        type: loc.type,
        parentId: loc.parentId,
        metadata: JSON.stringify(metadata),
      },
    });
  }

  for (const seed of DEVICES) {
    await db.device.upsert({
      where: { id: seed.id },
      update: {
        organizationId: org.id,
        locationId: seed.locationId,
        name: seed.name,
        type: seed.type,
        status: seed.status,
        health: seed.health,
        firmwareVersion: seed.firmware,
        macAddress: seed.mac,
        battery: seed.battery,
        signal: seed.signal,
        lastSeen: new Date(
          Date.now() - (seed.status === 'OFFLINE' ? 2 * 60 * 60_000 : Math.random() * 60_000)
        ),
        lastHeartbeat: new Date(Date.now() - Math.random() * 30_000),
        tags: JSON.stringify(seed.tags),
        notes: seed.notes ?? null,
        floorplanX: seed.floorplan.x,
        floorplanY: seed.floorplan.y,
        metadata: JSON.stringify({ ip: `10.0.1.${10 + seed.id.length}` }),
      },
      create: {
        id: seed.id,
        organizationId: org.id,
        locationId: seed.locationId,
        name: seed.name,
        type: seed.type,
        status: seed.status,
        health: seed.health,
        firmwareVersion: seed.firmware,
        macAddress: seed.mac,
        battery: seed.battery,
        signal: seed.signal,
        lastSeen: new Date(
          Date.now() - (seed.status === 'OFFLINE' ? 2 * 60 * 60_000 : Math.random() * 60_000)
        ),
        lastHeartbeat: new Date(Date.now() - Math.random() * 30_000),
        tags: JSON.stringify(seed.tags),
        notes: seed.notes ?? null,
        floorplanX: seed.floorplan.x,
        floorplanY: seed.floorplan.y,
        metadata: JSON.stringify({ ip: `10.0.1.${10 + seed.id.length}` }),
      },
    });

    const credentialHash = `sha256:${createHash('sha256').update(randomBytes(32)).digest('hex')}`;
    await db.deviceCredential.upsert({
      where: { deviceId: seed.id },
      update: {
        username: seed.credential.username,
        password: credentialHash,
        clientId: seed.credential.clientId,
      },
      create: {
        deviceId: seed.id,
        username: seed.credential.username,
        password: credentialHash,
        clientId: seed.credential.clientId,
      },
    });

    await db.deviceTwin.upsert({
      where: { deviceId: seed.id },
      update: {
        desired: JSON.stringify(seed.twinDesired),
        reported: JSON.stringify(seed.twinReported),
        ...(seed.twinVersion ? { version: seed.twinVersion } : {}),
      },
      create: {
        deviceId: seed.id,
        desired: JSON.stringify(seed.twinDesired),
        reported: JSON.stringify(seed.twinReported),
        ...(seed.twinVersion ? { version: seed.twinVersion } : {}),
      },
    });

    for (const s of seed.sensors) {
      const sensorId = `${seed.id}__${s.key}`;
      await db.sensor.upsert({
        where: { id: sensorId },
        update: {
          deviceId: seed.id,
          key: s.key,
          label: s.label,
          unit: s.unit,
          dataType: s.dataType,
          min: s.min ?? null,
          max: s.max ?? null,
        },
        create: {
          id: sensorId,
          deviceId: seed.id,
          key: s.key,
          label: s.label,
          unit: s.unit,
          dataType: s.dataType,
          min: s.min ?? null,
          max: s.max ?? null,
        },
      });
    }
  }

  // Seed telemetry history at 30-minute intervals: 7d for every numeric
  // sensor (Reports exports, aggregates) and 62d for power sensors, so the
  // Energy screen's Today / 7d / 30d windows — and their equal-duration
  // previous windows — all integrate real seeded samples.
  console.log('  Generating telemetry history (7d, power 62d)...');
  const now = Date.now();
  const halfHour = 30 * 60 * 1000;

  // Per-device power load profiles in watts, by Asia/Dhaka local hour
  // (UTC+6, no DST). Sized so 7d totals land near the Energy design:
  // Office Power Strip biggest, then Server Room Gateway (flat 24/7 load),
  // Kitchen Raspberry Pi, Living Room ESP32. A deterministic per-day factor
  // keeps the daily bars from repeating identically.
  const powerProfileWatts = (deviceId: string, ts: Date): number => {
    const local = new Date(ts.getTime() + 6 * 3_600_000);
    const hour = local.getUTCHours();
    const weekday = local.getUTCDay(); // 5=Fri, 6=Sat (Dhaka weekend)
    const dayKey = `${deviceId}|${local.toISOString().slice(0, 10)}`;
    let hash = 0;
    for (const ch of dayKey) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
    const dayFactor = 0.85 + (hash / 997) * 0.3;
    let watts: number;
    switch (deviceId) {
      case 'dev-office-arduino':
        watts = hour >= 9 && hour <= 18 ? 95 : hour >= 19 && hour <= 22 ? 65 : hour <= 6 ? 20 : 45;
        if (weekday === 5 || weekday === 6) watts *= hour >= 9 && hour <= 18 ? 0.55 : 0.85;
        break;
      case 'dev-server-gateway':
        watts = 36 + Math.sin((hour / 24) * Math.PI * 2) * 4;
        break;
      case 'dev-kitchen-rpi':
        watts = hour >= 7 && hour <= 9 ? 28 : hour >= 18 && hour <= 22 ? 24 : hour <= 6 ? 7 : 16;
        break;
      case 'dev-living-esp32':
        watts = hour >= 18 && hour <= 23 ? 20 : hour >= 7 && hour <= 17 ? 10 : 4;
        break;
      default:
        watts = 50;
    }
    return watts * dayFactor;
  };

  const telemetryRows: Array<{
    deviceId: string;
    sensorId: string;
    sensorKey: string;
    value: number;
    unit: string;
    quality: string;
    timestamp: Date;
  }> = [];
  for (const device of DEVICES) {
    if (device.status === 'OFFLINE') continue;
    for (const sensor of device.sensors) {
      if (sensor.dataType !== 'number') continue;
      const baseValue =
        device.id === 'dev-server-gateway' && sensor.key === 'temperature'
          ? 63 // server room runs hot — matches its CRITICAL status + alert
          : device.id === 'dev-greenhouse-esp' && sensor.key === 'soil'
            ? 34
            : device.id === 'dev-kitchen-rpi' && sensor.key === 'co2'
              ? 700
              : sensor.key === 'temperature'
                ? 24
                : sensor.key === 'humidity'
                  ? 55
                  : sensor.key === 'pressure'
                    ? 1013
                    : sensor.key === 'light'
                      ? 350
                      : sensor.key === 'co2'
                        ? 600
                        : sensor.key === 'soil'
                          ? 45
                          : sensor.key === 'voltage'
                            ? 230
                            : sensor.key === 'current'
                              ? 2.4
                              : 0;
      const historyDays = sensor.key === 'power' ? 62 : 7;
      for (let i = historyDays * 48; i >= 0; i--) {
        const ts = new Date(now - i * halfHour);
        const hourOfDay = ts.getHours();
        const dailySwing =
          sensor.key === 'temperature'
            ? Math.sin((hourOfDay / 24) * Math.PI * 2 - Math.PI / 2) * 4
            : sensor.key === 'light'
              ? Math.max(0, Math.sin(((hourOfDay - 6) / 12) * Math.PI)) * 500 - 200
              : 0;
        const noise = (Math.random() - 0.5) * (sensor.key === 'light' ? 100 : 2);
        const rawValue =
          sensor.key === 'power'
            ? powerProfileWatts(device.id, ts) + (Math.random() - 0.5) * 3
            : baseValue + dailySwing + noise;
        const value = Math.max(0, Math.round(rawValue * 100) / 100);
        const quality = Math.random() > 0.97 ? 'ESTIMATED' : 'GOOD';
        telemetryRows.push({
          deviceId: device.id,
          sensorId: `${device.id}__${sensor.key}`,
          sensorKey: sensor.key,
          value,
          unit: sensor.unit,
          quality,
          timestamp: ts,
        });
      }
    }
  }
  for (let i = 0; i < telemetryRows.length; i += 1000) {
    await db.telemetry.createMany({ data: telemetryRows.slice(i, i + 1000) });
  }
  console.log(`  Telemetry history seeded (${telemetryRows.length} readings)`);

  // Hourly + daily aggregates from the seeded readings, so long-range
  // telemetry exports read TelemetryAggregate immediately (the cron runner
  // and export backfill keep them fresh afterwards).
  const aggregateGroups = new Map<
    string,
    {
      deviceId: string;
      sensorKey: string;
      bucket: string;
      bucketStart: Date;
      sum: number;
      min: number;
      max: number;
      count: number;
    }
  >();
  for (const row of telemetryRows) {
    for (const bucket of ['hour', 'day'] as const) {
      const bucketStart = new Date(row.timestamp);
      if (bucket === 'hour') bucketStart.setUTCMinutes(0, 0, 0);
      else bucketStart.setUTCHours(0, 0, 0, 0);
      const key = `${row.deviceId}|${row.sensorKey}|${bucket}|${bucketStart.toISOString()}`;
      const group = aggregateGroups.get(key);
      if (!group) {
        aggregateGroups.set(key, {
          deviceId: row.deviceId,
          sensorKey: row.sensorKey,
          bucket,
          bucketStart,
          sum: row.value,
          min: row.value,
          max: row.value,
          count: 1,
        });
      } else {
        group.sum += row.value;
        group.min = Math.min(group.min, row.value);
        group.max = Math.max(group.max, row.value);
        group.count += 1;
      }
    }
  }
  const aggregateRows = [...aggregateGroups.values()].map((g) => ({
    deviceId: g.deviceId,
    sensorKey: g.sensorKey,
    bucket: g.bucket,
    bucketStart: g.bucketStart,
    avg: Math.round((g.sum / g.count) * 1000) / 1000,
    min: g.min,
    max: g.max,
    count: g.count,
  }));
  for (let i = 0; i < aggregateRows.length; i += 1000) {
    await db.telemetryAggregate.createMany({ data: aggregateRows.slice(i, i + 1000) });
  }
  console.log(`  Telemetry aggregates seeded (${aggregateRows.length} buckets)`);

  const alertRules = [
    {
      id: 'rule-temp-high',
      name: 'High Temperature',
      deviceId: 'dev-living-esp32',
      sensorKey: 'temperature',
      condition: 'GT',
      threshold: 30,
      severity: 'WARNING',
    },
    {
      id: 'rule-temp-critical',
      name: 'Critical Server Temp',
      deviceId: 'dev-server-gateway',
      sensorKey: 'temperature',
      condition: 'GT',
      threshold: 60,
      severity: 'CRITICAL',
    },
    {
      id: 'rule-humidity-low',
      name: 'Low Humidity',
      deviceId: 'dev-living-esp32',
      sensorKey: 'humidity',
      condition: 'LT',
      threshold: 30,
      severity: 'INFO',
    },
    {
      id: 'rule-co2-high',
      name: 'Elevated CO2',
      deviceId: 'dev-kitchen-rpi',
      sensorKey: 'co2',
      condition: 'GT',
      threshold: 1000,
      severity: 'WARNING',
    },
    {
      id: 'rule-battery-low',
      name: 'Battery Below 20%',
      deviceId: 'dev-greenhouse-esp',
      sensorKey: null,
      condition: 'BATTERY_BELOW',
      threshold: 20,
      severity: 'WARNING',
    },
    {
      id: 'rule-device-offline',
      name: 'Garage Device Offline',
      deviceId: 'dev-garage-generic',
      sensorKey: null,
      condition: 'OFFLINE_FOR',
      threshold: 5,
      severity: 'CRITICAL',
    },
    {
      id: 'rule-soil-dry',
      name: 'Dry Soil',
      deviceId: 'dev-greenhouse-esp',
      sensorKey: 'soil',
      condition: 'LT',
      threshold: 30,
      severity: 'INFO',
    },
  ];
  for (const rule of alertRules) {
    await db.alertRule.upsert({
      where: { id: rule.id },
      update: {
        organizationId: org.id,
        deviceId: rule.deviceId,
        sensorKey: rule.sensorKey,
        name: rule.name,
        condition: rule.condition,
        threshold: rule.threshold,
        severity: rule.severity,
      },
      create: {
        id: rule.id,
        organizationId: org.id,
        deviceId: rule.deviceId,
        sensorKey: rule.sensorKey,
        name: rule.name,
        condition: rule.condition,
        threshold: rule.threshold,
        severity: rule.severity,
        enabled: true,
        cooldownSeconds: 300,
      },
    });
  }

  await db.alertEvent.create({
    data: {
      organizationId: org.id,
      ruleId: 'rule-temp-critical',
      deviceId: 'dev-server-gateway',
      ruleName: 'Critical Server Temp',
      severity: 'CRITICAL',
      status: 'TRIGGERED',
      message: 'Server room temperature exceeded 60C threshold.',
      context: JSON.stringify({ value: 67.4, threshold: 60 }),
    },
  });
  await db.alertEvent.create({
    data: {
      organizationId: org.id,
      ruleId: 'rule-device-offline',
      deviceId: 'dev-garage-generic',
      ruleName: 'Garage Device Offline',
      severity: 'CRITICAL',
      status: 'ACKNOWLEDGED',
      message: 'Garage Door Controller has been offline for over 5 minutes.',
      context: JSON.stringify({ lastSeen: new Date(Date.now() - 7200_000).toISOString() }),
      acknowledgedAt: new Date(),
      acknowledgedBy: user.name,
    },
  });

  // Resolved alert history across the last 30 days, so the Alert history
  // export has real triggered → acknowledged → resolved rows with durations.
  const ALERT_HISTORY = [
    {
      ruleId: 'rule-temp-high',
      deviceId: 'dev-living-esp32',
      ruleName: 'High Temperature',
      severity: 'WARNING',
      daysAgo: 2,
      durationMin: 47,
      message: 'Living room temperature exceeded 30C threshold.',
    },
    {
      ruleId: 'rule-co2-high',
      deviceId: 'dev-kitchen-rpi',
      ruleName: 'Elevated CO2',
      severity: 'WARNING',
      daysAgo: 4,
      durationMin: 32,
      message: 'Kitchen CO2 exceeded 1000 ppm.',
    },
    {
      ruleId: 'rule-temp-critical',
      deviceId: 'dev-server-gateway',
      ruleName: 'Critical Server Temp',
      severity: 'CRITICAL',
      daysAgo: 6,
      durationMin: 118,
      message: 'Server room temperature exceeded 60C threshold.',
    },
    {
      ruleId: 'rule-soil-dry',
      deviceId: 'dev-greenhouse-esp',
      ruleName: 'Dry Soil',
      severity: 'INFO',
      daysAgo: 8,
      durationMin: 360,
      message: 'Greenhouse soil moisture below 30%.',
    },
    {
      ruleId: 'rule-battery-low',
      deviceId: 'dev-greenhouse-esp',
      ruleName: 'Battery Below 20%',
      severity: 'WARNING',
      daysAgo: 11,
      durationMin: 1440,
      message: 'Greenhouse Monitor battery below 20%.',
    },
    {
      ruleId: 'rule-temp-high',
      deviceId: 'dev-living-esp32',
      ruleName: 'High Temperature',
      severity: 'WARNING',
      daysAgo: 14,
      durationMin: 58,
      message: 'Living room temperature exceeded 30C threshold.',
    },
    {
      ruleId: 'rule-humidity-low',
      deviceId: 'dev-living-esp32',
      ruleName: 'Low Humidity',
      severity: 'INFO',
      daysAgo: 18,
      durationMin: 210,
      message: 'Living room humidity below 30%.',
    },
    {
      ruleId: 'rule-co2-high',
      deviceId: 'dev-kitchen-rpi',
      ruleName: 'Elevated CO2',
      severity: 'WARNING',
      daysAgo: 22,
      durationMin: 26,
      message: 'Kitchen CO2 exceeded 1000 ppm.',
    },
    {
      ruleId: 'rule-device-offline',
      deviceId: 'dev-garage-generic',
      ruleName: 'Garage Device Offline',
      severity: 'CRITICAL',
      daysAgo: 26,
      durationMin: 95,
      message: 'Garage Door Controller offline for over 5 minutes.',
    },
  ];
  for (const event of ALERT_HISTORY) {
    const triggeredAt = new Date(Date.now() - event.daysAgo * 86_400_000);
    const acknowledgedAt = new Date(triggeredAt.getTime() + 9 * 60_000);
    const resolvedAt = new Date(triggeredAt.getTime() + event.durationMin * 60_000);
    await db.alertEvent.create({
      data: {
        organizationId: org.id,
        ruleId: event.ruleId,
        deviceId: event.deviceId,
        ruleName: event.ruleName,
        severity: event.severity,
        status: 'RESOLVED',
        message: event.message,
        context: JSON.stringify({ seeded: true }),
        triggeredAt,
        acknowledgedAt,
        acknowledgedBy: user.name,
        resolvedAt,
        createdAt: triggeredAt,
      },
    });
  }

  const automationNodes = [
    {
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: {
        label: 'Telemetry: Temperature',
        kind: 'telemetry_received',
        config: { deviceId: 'dev-living-esp32', sensorKey: 'temperature' },
      },
    },
    {
      id: 'n2',
      type: 'condition',
      position: { x: 280, y: 0 },
      data: {
        label: 'Temperature > 30C',
        kind: 'gt',
        config: { sensorKey: 'temperature', threshold: 30 },
      },
    },
    {
      id: 'n3',
      type: 'action',
      position: { x: 560, y: -80 },
      data: {
        label: 'Turn Fan ON',
        kind: 'send_command',
        config: { deviceId: 'dev-living-esp32', payload: { fan: true } },
      },
    },
    {
      id: 'n4',
      type: 'notification',
      position: { x: 560, y: 80 },
      data: {
        label: 'Notify: High Temp',
        kind: 'notify',
        config: {
          category: 'ALERT',
          title: 'High Temperature Alert',
          message: 'Living room fan activated.',
        },
      },
    },
  ];
  const automationEdges = [
    { id: 'e1', source: 'n1', target: 'n2' },
    { id: 'e2', source: 'n2', target: 'n3' },
    { id: 'e3', source: 'n2', target: 'n4' },
  ];

  await db.automation.upsert({
    where: { id: 'auto-cooling' },
    update: {
      organizationId: org.id,
      name: 'Smart Cooling',
      description: 'Activates fan and notifies when living room temperature exceeds 30C.',
      triggerType: 'TELEMETRY',
      triggerConfig: JSON.stringify({ deviceId: 'dev-living-esp32', sensorKey: 'temperature' }),
      nodes: JSON.stringify(automationNodes),
      edges: JSON.stringify(automationEdges),
    },
    create: {
      id: 'auto-cooling',
      organizationId: org.id,
      name: 'Smart Cooling',
      enabled: true,
      description: 'Activates fan and notifies when living room temperature exceeds 30C.',
      triggerType: 'TELEMETRY',
      triggerConfig: JSON.stringify({ deviceId: 'dev-living-esp32', sensorKey: 'temperature' }),
      nodes: JSON.stringify(automationNodes),
      edges: JSON.stringify(automationEdges),
    },
  });

  const co2Nodes = [
    {
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: {
        label: 'Telemetry: CO2',
        kind: 'telemetry_received',
        config: { deviceId: 'dev-kitchen-rpi', sensorKey: 'co2' },
      },
    },
    {
      id: 'n2',
      type: 'condition',
      position: { x: 280, y: 0 },
      data: { label: 'CO2 > 1000 ppm', kind: 'gt', config: { sensorKey: 'co2', threshold: 1000 } },
    },
    {
      id: 'n3',
      type: 'action',
      position: { x: 560, y: 0 },
      data: {
        label: 'Vent ON',
        kind: 'send_command',
        config: { deviceId: 'dev-kitchen-rpi', payload: { vent: true } },
      },
    },
  ];
  await db.automation.upsert({
    where: { id: 'auto-ventilation' },
    update: {
      organizationId: org.id,
      name: 'Auto Ventilation',
      description: 'Opens ventilation when kitchen CO2 exceeds 1000 ppm.',
      triggerType: 'TELEMETRY',
      triggerConfig: JSON.stringify({ deviceId: 'dev-kitchen-rpi', sensorKey: 'co2' }),
      nodes: JSON.stringify(co2Nodes),
      edges: JSON.stringify([
        { id: 'e1', source: 'n1', target: 'n2' },
        { id: 'e2', source: 'n2', target: 'n3' },
      ]),
    },
    create: {
      id: 'auto-ventilation',
      organizationId: org.id,
      name: 'Auto Ventilation',
      enabled: true,
      description: 'Opens ventilation when kitchen CO2 exceeds 1000 ppm.',
      triggerType: 'TELEMETRY',
      triggerConfig: JSON.stringify({ deviceId: 'dev-kitchen-rpi', sensorKey: 'co2' }),
      nodes: JSON.stringify(co2Nodes),
      edges: JSON.stringify([
        { id: 'e1', source: 'n1', target: 'n2' },
        { id: 'e2', source: 'n2', target: 'n3' },
      ]),
    },
  });

  const offlineNodes = [
    {
      id: 'n1',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: {
        label: 'Device Offline',
        kind: 'device_offline',
        config: { deviceId: 'dev-garage-generic' },
      },
    },
    {
      id: 'n2',
      type: 'notification',
      position: { x: 320, y: 0 },
      data: {
        label: 'Notify: Device Offline',
        kind: 'notify',
        config: {
          category: 'DEVICE',
          title: 'Device Offline',
          message: 'Garage Door Controller is offline.',
        },
      },
    },
  ];
  await db.automation.upsert({
    where: { id: 'auto-offline-alert' },
    update: {
      organizationId: org.id,
      name: 'Device Offline Alert',
      enabled: false,
      description: 'Sends a notification when the garage controller goes offline.',
      triggerType: 'DEVICE_OFFLINE',
      triggerConfig: JSON.stringify({ deviceId: 'dev-garage-generic' }),
      nodes: JSON.stringify(offlineNodes),
      edges: JSON.stringify([{ id: 'e1', source: 'n1', target: 'n2' }]),
    },
    create: {
      id: 'auto-offline-alert',
      organizationId: org.id,
      name: 'Device Offline Alert',
      enabled: false,
      description: 'Sends a notification when the garage controller goes offline.',
      triggerType: 'DEVICE_OFFLINE',
      triggerConfig: JSON.stringify({ deviceId: 'dev-garage-generic' }),
      nodes: JSON.stringify(offlineNodes),
      edges: JSON.stringify([{ id: 'e1', source: 'n1', target: 'n2' }]),
    },
  });

  const notifs = [
    {
      category: 'ALERT',
      title: 'Critical Server Temperature',
      message: 'Server room gateway reached 67.4C (threshold 60C).',
    },
    {
      category: 'DEVICE',
      title: 'Garage Device Offline',
      message: 'Garage Door Controller has been offline for 2 hours.',
    },
    {
      category: 'AUTOMATION',
      title: 'Smart Cooling Executed',
      message: 'Living room fan activated due to temperature threshold.',
    },
    {
      category: 'SYSTEM',
      title: 'Welcome to SensorGrid',
      message: 'Your demo workspace is ready. Connect a device to begin.',
    },
  ];
  for (const n of notifs) {
    await db.notification.create({
      data: {
        userId: user.id,
        organizationId: org.id,
        category: n.category,
        title: n.title,
        message: n.message,
        read: false,
      },
    });
  }

  const audits = [
    {
      action: 'auth.sign_in',
      targetType: 'USER',
      targetId: 'user-rahim',
      targetName: 'Rahim Uddin',
      actorId: 'user-rahim',
      actorName: 'Rahim Uddin',
      metadata: {},
      minutesAgo: 2 * 60,
    },
    {
      action: 'auth.sign_in',
      targetType: 'USER',
      targetId: 'user-nusrat',
      targetName: 'Nusrat Jahan',
      actorId: 'user-nusrat',
      actorName: 'Nusrat Jahan',
      metadata: {},
      minutesAgo: 26 * 60,
    },
    {
      action: 'auth.sign_in',
      targetType: 'USER',
      targetId: 'user-tanvir',
      targetName: 'Tanvir Hasan',
      actorId: 'user-tanvir',
      actorName: 'Tanvir Hasan',
      metadata: {},
      minutesAgo: 3 * 24 * 60,
    },
    {
      action: 'device.create',
      targetType: 'DEVICE',
      targetId: 'dev-server-gateway',
      targetName: 'Server Room Gateway',
      actorName: 'SensorGrid Operator',
      metadata: { type: 'GATEWAY' },
    },
    {
      action: 'automation.create',
      targetType: 'AUTOMATION',
      targetId: 'auto-cooling',
      targetName: 'Smart Cooling',
      actorName: 'SensorGrid Operator',
      metadata: {},
    },
    {
      action: 'alert.acknowledge',
      targetType: 'ALERT',
      targetId: null,
      targetName: 'Garage Device Offline',
      actorName: 'SensorGrid Operator',
      metadata: {},
    },
    {
      action: 'device.command',
      targetType: 'COMMAND',
      targetId: null,
      targetName: 'Living Room ESP32',
      actorName: 'SensorGrid Operator',
      metadata: { payload: { fan: true } },
    },
    // Device Twin sync history for the Bedroom Sensor Hub demo.
    {
      action: 'twin.apply',
      targetType: 'DEVICE',
      targetId: 'dev-bedroom-esp',
      targetName: 'Bedroom Sensor Hub',
      actorName: 'SensorGrid Operator',
      metadata: {
        deviceId: 'dev-bedroom-esp',
        changes: [{ key: 'reportIntervalSec', from: 60, to: 30 }],
        status: 'APPLIED',
      },
      minutesAgo: 25,
    },
    {
      action: 'twin.apply',
      targetType: 'DEVICE',
      targetId: 'dev-bedroom-esp',
      targetName: 'Bedroom Sensor Hub',
      actorName: 'Automation · Heat watch',
      metadata: {
        deviceId: 'dev-bedroom-esp',
        changes: [{ key: 'alertThresholdC', to: 32 }],
        status: 'APPLIED',
      },
      minutesAgo: 110,
    },
    {
      action: 'twin.apply',
      targetType: 'DEVICE',
      targetId: 'dev-bedroom-esp',
      targetName: 'Bedroom Sensor Hub',
      actorName: 'SensorGrid Operator',
      metadata: {
        deviceId: 'dev-bedroom-esp',
        changes: [{ key: 'led', to: 'on' }],
        status: 'SUPERSEDED',
      },
      minutesAgo: 26 * 60,
    },
  ];
  for (let i = 0; i < audits.length; i++) {
    const a = audits[i];
    await db.auditLog.create({
      data: {
        organizationId: org.id,
        actorId: (a as { actorId?: string }).actorId ?? user.id,
        actorName: a.actorName,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        targetName: a.targetName,
        metadata: JSON.stringify(a.metadata),
        ipAddress: '10.0.1.12',
        createdAt: new Date(
          Date.now() - ((a as { minutesAgo?: number }).minutesAgo ?? (i + 1) * 7) * 60_000
        ),
      },
    });
  }

  await db.command.create({
    data: {
      deviceId: 'dev-living-esp32',
      userId: user.id,
      senderName: 'SensorGrid Operator',
      payload: JSON.stringify({ fan: true, speed: 2 }),
      topic: 'sensorgrid/sensorgrid-hq/dev-living-esp32/command',
      status: 'COMPLETED',
      result: JSON.stringify({ ok: true, applied: true }),
      attempts: 1,
      createdAt: new Date(Date.now() - 30 * 60_000),
      sentAt: new Date(Date.now() - 30 * 60_000),
      acknowledgedAt: new Date(Date.now() - 29 * 60_000),
      completedAt: new Date(Date.now() - 29 * 60_000),
    },
  });
  await db.command.create({
    data: {
      deviceId: 'dev-office-arduino',
      userId: user.id,
      senderName: 'SensorGrid Operator',
      payload: JSON.stringify({ outlet2: true }),
      topic: 'sensorgrid/sensorgrid-hq/dev-office-arduino/command',
      status: 'FAILED',
      error: 'Device rejected payload: outlet2 not configurable while outlet3 is active.',
      attempts: 1,
      createdAt: new Date(Date.now() - 50 * 60_000),
      sentAt: new Date(Date.now() - 50 * 60_000),
    },
  });

  // Demo developer credentials. Plaintexts are generated at seed time and
  // never printed or stored — only SHA-256 hashes land in the database, so
  // the Developer screen shows masked keys exactly like production. The
  // forced last-four suffixes match the design mock.
  const demoKey = (prefix: string, lastFour: string) => {
    const plaintext = `${prefix}_${randomBytes(21).toString('base64url')}${lastFour}`;
    return {
      prefix,
      lastFour,
      keyHash: createHash('sha256').update(plaintext).digest('hex'),
    };
  };
  const DEMO_API_KEYS = [
    {
      id: 'key-grafana',
      name: 'Grafana datasource',
      environment: 'live',
      scopes: ['telemetry:read'],
      lastFour: '4f2a',
      createdDaysAgo: 14,
      lastUsedMinutesAgo: 12,
    },
    {
      id: 'key-home-bridge',
      name: 'Home automation bridge',
      environment: 'live',
      scopes: ['devices:read', 'commands:write'],
      lastFour: '91bc',
      createdDaysAgo: 30,
      lastUsedMinutesAgo: 60,
    },
    {
      id: 'key-ci-smoke',
      name: 'CI smoke test',
      environment: 'test',
      scopes: ['telemetry:read'],
      lastFour: '77e0',
      createdDaysAgo: 42,
      lastUsedMinutesAgo: null,
    },
  ];
  for (const key of DEMO_API_KEYS) {
    const generated = demoKey(key.environment === 'test' ? 'sg_test' : 'sg_live', key.lastFour);
    const fields = {
      organizationId: org.id,
      createdById: user.id,
      name: key.name,
      environment: key.environment,
      scopes: JSON.stringify(key.scopes),
      lastUsedAt:
        key.lastUsedMinutesAgo === null
          ? null
          : new Date(Date.now() - key.lastUsedMinutesAgo * 60_000),
      createdAt: new Date(Date.now() - key.createdDaysAgo * 86_400_000),
    };
    await db.apiKey.upsert({
      where: { id: key.id },
      update: fields,
      create: { id: key.id, ...fields, ...generated },
    });
  }

  const demoSecret = () => {
    const plaintext = `whsec_${randomBytes(24).toString('base64url')}`;
    return {
      secretHash: createHash('sha256').update(plaintext).digest('hex'),
      secretLastFour: plaintext.slice(-4),
    };
  };
  const DEMO_WEBHOOKS = [
    {
      id: 'hook-example',
      url: 'https://hooks.example.com/sensorgrid',
      description: 'Alerts and device presence',
      events: ['alert.triggered', 'device.offline'],
      lastDeliveryMinutesAgo: 48,
    },
    {
      id: 'hook-ingest',
      url: 'https://api.example.org/ingest',
      description: 'Automation audit sink',
      events: ['automation.executed'],
      lastDeliveryMinutesAgo: 9,
    },
  ];
  for (const hook of DEMO_WEBHOOKS) {
    const fields = {
      organizationId: org.id,
      createdById: user.id,
      url: hook.url,
      description: hook.description,
      events: JSON.stringify(hook.events),
      enabled: true,
      lastDeliveryAt: new Date(Date.now() - hook.lastDeliveryMinutesAgo * 60_000),
    };
    await db.webhook.upsert({
      where: { id: hook.id },
      update: fields,
      create: { id: hook.id, ...fields, ...demoSecret() },
    });
  }

  // Delivery log: one healthy delivery, one mid-retry (next attempt in the
  // future so opening the screen does not fire it), one older failure.
  const demoDelivery = (
    id: string,
    webhookId: string,
    event: string,
    data: Record<string, unknown>
  ) =>
    JSON.stringify({
      id,
      event,
      createdAt: new Date().toISOString(),
      organizationId: org.id,
      data,
    });
  const DEMO_DELIVERIES = [
    {
      id: 'delivery-demo-alert',
      webhookId: 'hook-example',
      event: 'alert.triggered',
      status: 'DELIVERED',
      attempt: 1,
      responseStatus: 200,
      error: null,
      durationMs: 184,
      minutesAgo: 48,
      nextRetryAt: null,
      data: { ruleName: 'Critical Server Temp', severity: 'CRITICAL', value: 67.4 },
    },
    {
      id: 'delivery-demo-retry',
      webhookId: 'hook-ingest',
      event: 'automation.executed',
      status: 'RETRYING',
      attempt: 3,
      responseStatus: 500,
      error: 'Endpoint returned 500',
      durationMs: 412,
      minutesAgo: 9,
      nextRetryAt: new Date(Date.now() + 30 * 60_000),
      data: { automationName: 'Smart Cooling', status: 'COMPLETED' },
    },
    {
      id: 'delivery-demo-test',
      webhookId: 'hook-example',
      event: 'webhook.test',
      status: 'DELIVERED',
      attempt: 1,
      responseStatus: 200,
      error: null,
      durationMs: 96,
      minutesAgo: 60 * 26,
      nextRetryAt: null,
      data: { message: 'SensorGrid test ping — your endpoint is wired up.' },
    },
  ];
  for (const delivery of DEMO_DELIVERIES) {
    const at = new Date(Date.now() - delivery.minutesAgo * 60_000);
    const fields = {
      webhookId: delivery.webhookId,
      event: delivery.event,
      payload: demoDelivery(delivery.id, delivery.webhookId, delivery.event, delivery.data),
      status: delivery.status,
      attempt: delivery.attempt,
      maxAttempts: 5,
      responseStatus: delivery.responseStatus,
      error: delivery.error,
      durationMs: delivery.durationMs,
      nextRetryAt: delivery.nextRetryAt,
      deliveredAt: delivery.status === 'DELIVERED' ? at : null,
      createdAt: at,
    };
    await db.webhookDelivery.upsert({
      where: { id: delivery.id },
      update: fields,
      create: { id: delivery.id, ...fields },
    });
  }

  // Demo report schedules matching the design. nextRunAt is computed from
  // seed time (UTC) so the cron runner picks them up when due; lastRunAt
  // reflects the seeded export log below. Recipients are stored only —
  // email delivery is not configured and the UI says so.
  const nextWeekly = (weekday: number, hour: number, minute: number) => {
    const from = new Date();
    for (let add = 0; add <= 7; add++) {
      const candidate = new Date(from.getTime() + add * 86_400_000);
      candidate.setUTCHours(hour, minute, 0, 0);
      if (candidate.getUTCDay() === weekday && candidate.getTime() > from.getTime()) {
        return candidate;
      }
    }
    return null;
  };
  const nextMonthly = (day: number, hour: number, minute: number) => {
    const from = new Date();
    for (let add = 0; add <= 1; add++) {
      const candidate = new Date(
        Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + add, day, hour, minute)
      );
      if (candidate.getTime() > from.getTime()) return candidate;
    }
    return null;
  };
  const lastMondayRun = (() => {
    const d = new Date();
    d.setUTCHours(8, 0, 0, 0);
    while (d.getUTCDay() !== 1 || d.getTime() > Date.now()) {
      d.setTime(d.getTime() - 86_400_000);
    }
    return d;
  })();
  const DEMO_REPORTS = [
    {
      id: 'report-weekly-fleet',
      name: 'Weekly fleet health',
      description: 'Offline devices, battery, alert count',
      kind: 'fleet',
      rangeDays: 7,
      deviceId: null,
      schedule: 'weekly',
      scheduleTime: '08:00',
      scheduleDay: 1,
      recipients: ['owner@sensorgrid.demo'],
      enabled: true,
      lastRunAt: lastMondayRun,
      nextRunAt: nextWeekly(1, 8, 0),
      lastRunNote:
        'Export ready in Reports · email not sent (no mail provider configured) · recipients: owner@sensorgrid.demo',
    },
    {
      id: 'report-monthly-energy',
      name: 'Monthly energy',
      description: 'kWh + cost by device',
      kind: 'energy',
      rangeDays: 30,
      deviceId: null,
      schedule: 'monthly',
      scheduleTime: '00:05',
      scheduleDay: 1,
      recipients: ['owner@sensorgrid.demo', 'rahim@sensorgrid.demo'],
      enabled: true,
      lastRunAt: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 5)),
      nextRunAt: nextMonthly(1, 0, 5),
      lastRunNote:
        'Export ready in Reports · email not sent (no mail provider configured) · recipients: owner@sensorgrid.demo, rahim@sensorgrid.demo',
    },
    {
      id: 'report-greenhouse-daily',
      name: 'Greenhouse daily',
      description: 'Temp/humidity min-max-avg',
      kind: 'telemetry',
      rangeDays: 1,
      deviceId: 'dev-greenhouse-esp',
      schedule: 'daily',
      scheduleTime: '21:00',
      scheduleDay: null,
      recipients: ['nusrat@sensorgrid.demo'],
      enabled: false,
      lastRunAt: null,
      nextRunAt: null,
      lastRunNote: null,
    },
  ];
  for (const report of DEMO_REPORTS) {
    const fields = {
      organizationId: org.id,
      createdById: user.id,
      deviceId: report.deviceId,
      name: report.name,
      description: report.description,
      kind: report.kind,
      format: 'csv',
      rangeDays: report.rangeDays,
      schedule: report.schedule,
      scheduleTime: report.scheduleTime,
      scheduleDay: report.scheduleDay,
      recipients: JSON.stringify(report.recipients),
      enabled: report.enabled,
      lastRunAt: report.lastRunAt,
      nextRunAt: report.nextRunAt,
      lastRunNote: report.lastRunNote,
    };
    await db.reportConfig.upsert({
      where: { id: report.id },
      update: fields,
      create: { id: report.id, ...fields },
    });
  }

  // Recent-exports log with real row counts/byte sizes measured from the
  // seeded data (hourly-aggregate telemetry CSV + 30d alert CSV), so the
  // numbers on screen are the numbers a re-download regenerates.
  const exportWindowEnd = new Date();
  const telemetryWindowStart = new Date(exportWindowEnd.getTime() - 7 * 86_400_000);
  const seededAggregates = await db.telemetryAggregate.findMany({
    where: { bucket: 'hour', bucketStart: { gte: telemetryWindowStart, lt: exportWindowEnd } },
    orderBy: { bucketStart: 'asc' },
  });
  const deviceNameById = new Map(DEVICES.map((d) => [d.id, d.name]));
  const telemetryCsvBytes = Buffer.byteLength(
    [
      'bucket_start_utc,device_id,device_name,sensor,avg,min,max,samples',
      ...seededAggregates.map((a) =>
        [
          a.bucketStart.toISOString(),
          a.deviceId,
          deviceNameById.get(a.deviceId) ?? '',
          a.sensorKey,
          a.avg,
          a.min,
          a.max,
          a.count,
        ].join(',')
      ),
    ].join('\r\n') + '\r\n',
    'utf8'
  );
  const dayStamp = (d: Date) => d.toISOString().slice(0, 10);
  await db.reportExport.create({
    data: {
      id: 'export-demo-telemetry',
      organizationId: org.id,
      createdById: user.id,
      kind: 'telemetry',
      format: 'csv',
      filename: `telemetry-${dayStamp(telemetryWindowStart)}_${dayStamp(exportWindowEnd)}.csv`,
      rangeLabel: '7 days',
      rangeStart: telemetryWindowStart,
      rangeEnd: exportWindowEnd,
      rowCount: seededAggregates.length,
      byteSize: telemetryCsvBytes,
      source: 'manual',
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 3 * 3_600_000),
    },
  });
  const alertsWindowStart = new Date(exportWindowEnd.getTime() - 30 * 86_400_000);
  const seededAlerts = await db.alertEvent.findMany({
    where: {
      organizationId: org.id,
      triggeredAt: { gte: alertsWindowStart, lt: exportWindowEnd },
    },
    include: { device: { select: { name: true } } },
    orderBy: { triggeredAt: 'asc' },
  });
  const alertsCsvBytes = Buffer.byteLength(
    [
      'triggered_at_utc,acknowledged_at_utc,resolved_at_utc,duration_minutes,status,severity,rule,device_id,device_name,acknowledged_by,message',
      ...seededAlerts.map((e) =>
        [
          e.triggeredAt.toISOString(),
          e.acknowledgedAt?.toISOString() ?? '',
          e.resolvedAt?.toISOString() ?? '',
          e.resolvedAt
            ? Math.round(((e.resolvedAt.getTime() - e.triggeredAt.getTime()) / 60_000) * 10) / 10
            : '',
          e.status,
          e.severity,
          e.ruleName,
          e.deviceId ?? '',
          e.device?.name ?? '',
          e.acknowledgedBy ?? '',
          `"${e.message.replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ].join('\r\n') + '\r\n',
    'utf8'
  );
  await db.reportExport.create({
    data: {
      id: 'export-demo-alerts',
      organizationId: org.id,
      createdById: user.id,
      kind: 'alerts',
      format: 'csv',
      filename: `alerts-${dayStamp(alertsWindowStart)}_${dayStamp(exportWindowEnd)}.csv`,
      rangeLabel: '30 days',
      rangeStart: alertsWindowStart,
      rangeEnd: exportWindowEnd,
      rowCount: seededAlerts.length,
      byteSize: alertsCsvBytes,
      source: 'manual',
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 26 * 3_600_000),
    },
  });

  // Demo scenes (Operations > Scenes) matching the design: Morning/Movie
  // armed, Bedtime/Away disarmed (toggle arms the schedule; manual apply
  // always works). Every action writes a real twin key on a seeded device,
  // so confirmation chips derive from actual reported state: Movie's
  // bedroom led target is pending (hub still reports "on"), Bedtime/Away
  // garage actions are offline-pending. Re-seeding resets these four
  // scenes and their actions, like the seeded automations.
  const dhakaInstant = (daysAgo: number, hour: number, minute: number) => {
    // Asia/Dhaka is UTC+6 year-round (no DST).
    const nowDhaka = new Date(Date.now() + 6 * 3_600_000);
    return new Date(
      Date.UTC(
        nowDhaka.getUTCFullYear(),
        nowDhaka.getUTCMonth(),
        nowDhaka.getUTCDate() - daysAgo,
        hour - 6,
        minute
      )
    );
  };
  const lastMorningRun =
    dhakaInstant(0, 7, 0).getTime() <= Date.now() ? dhakaInstant(0, 7, 0) : dhakaInstant(1, 7, 0);
  const DEMO_SCENES = [
    {
      id: 'scene-morning',
      name: 'Morning',
      description: 'Lights on \u00b7 report interval 10s \u00b7 alerts normal',
      icon: 'sunrise',
      enabled: true,
      scheduleTime: '07:00',
      lastAppliedAt: lastMorningRun,
      lastAppliedBy: 'Scene schedule',
      // Stamped so cron does not fire a catch-up right after seeding.
      lastScheduledAt: lastMorningRun,
      applyCount: 21,
      actions: [
        { deviceId: 'dev-living-esp32', key: 'led', value: true },
        { deviceId: 'dev-living-esp32', key: 'brightness', value: 80 },
        { deviceId: 'dev-bedroom-esp', key: 'led', value: 'on' },
        { deviceId: 'dev-bedroom-esp', key: 'reportIntervalSec', value: 10 },
        { deviceId: 'dev-kitchen-rpi', key: 'vent', value: true },
        { deviceId: 'dev-office-arduino', key: 'outlet1', value: true },
        { deviceId: 'dev-greenhouse-esp', key: 'fan', value: true },
        { deviceId: 'dev-living-presence', key: 'sensitivity', value: 'medium' },
      ],
    },
    {
      id: 'scene-movie',
      name: 'Movie',
      description: 'Living LED dim \u00b7 bedroom LED off \u00b7 presence sensitivity low',
      icon: 'clapperboard',
      enabled: true,
      scheduleTime: null,
      lastAppliedAt: dhakaInstant(1, 22, 4),
      lastAppliedBy: 'SensorGrid Operator',
      lastScheduledAt: null,
      applyCount: 12,
      actions: [
        { deviceId: 'dev-living-esp32', key: 'brightness', value: 20 },
        { deviceId: 'dev-bedroom-esp', key: 'led', value: 'off' },
        { deviceId: 'dev-office-arduino', key: 'outlet3', value: true },
        { deviceId: 'dev-living-presence', key: 'sensitivity', value: 'low' },
      ],
    },
    {
      id: 'scene-bedtime',
      name: 'Bedtime',
      description: 'All LEDs off \u00b7 interval 60s \u00b7 critical alerts only',
      icon: 'moon',
      enabled: false,
      scheduleTime: '23:30',
      lastAppliedAt: dhakaInstant(2, 23, 30),
      lastAppliedBy: 'SensorGrid Operator',
      lastScheduledAt: null,
      applyCount: 9,
      actions: [
        { deviceId: 'dev-living-esp32', key: 'led', value: false },
        { deviceId: 'dev-living-esp32', key: 'fan', value: false },
        { deviceId: 'dev-bedroom-esp', key: 'led', value: 'off' },
        { deviceId: 'dev-bedroom-esp', key: 'reportIntervalSec', value: 60 },
        { deviceId: 'dev-kitchen-rpi', key: 'vent', value: false },
        { deviceId: 'dev-greenhouse-esp', key: 'pump', value: false },
        { deviceId: 'dev-greenhouse-esp', key: 'fan', value: false },
        { deviceId: 'dev-office-arduino', key: 'outlet1', value: false },
        { deviceId: 'dev-office-arduino', key: 'outlet2', value: false },
        { deviceId: 'dev-office-arduino', key: 'outlet3', value: false },
        { deviceId: 'dev-server-gateway', key: 'alarm', value: true },
        { deviceId: 'dev-living-presence', key: 'sensitivity', value: 'high' },
        { deviceId: 'dev-garage-generic', key: 'door', value: 'closed' },
      ],
    },
    {
      id: 'scene-away',
      name: 'Away',
      description: 'Presence armed \u00b7 power strip off \u00b7 offline alerts on',
      icon: 'shield',
      enabled: false,
      scheduleTime: null,
      lastAppliedAt: null,
      lastAppliedBy: null,
      lastScheduledAt: null,
      applyCount: 0,
      actions: [
        { deviceId: 'dev-living-presence', key: 'sensitivity', value: 'high' },
        { deviceId: 'dev-office-arduino', key: 'outlet1', value: false },
        { deviceId: 'dev-office-arduino', key: 'outlet2', value: false },
        { deviceId: 'dev-office-arduino', key: 'outlet3', value: false },
        { deviceId: 'dev-living-esp32', key: 'led', value: false },
        { deviceId: 'dev-living-esp32', key: 'fan', value: false },
        { deviceId: 'dev-bedroom-esp', key: 'led', value: 'off' },
        { deviceId: 'dev-bedroom-esp', key: 'reportIntervalSec', value: 60 },
        { deviceId: 'dev-kitchen-rpi', key: 'vent', value: false },
        { deviceId: 'dev-greenhouse-esp', key: 'pump', value: false },
        { deviceId: 'dev-garage-generic', key: 'door', value: 'closed' },
      ],
    },
  ];
  for (const scene of DEMO_SCENES) {
    const { actions, id: _sceneId, ...fields } = scene;
    await db.scene.upsert({
      where: { id: scene.id },
      update: { organizationId: org.id, createdById: user.id, ...fields },
      create: { id: scene.id, organizationId: org.id, createdById: user.id, ...fields },
    });
    await db.sceneAction.deleteMany({ where: { sceneId: scene.id } });
    await db.sceneAction.createMany({
      data: actions.map((action, i) => ({
        sceneId: scene.id,
        deviceId: action.deviceId,
        key: action.key,
        value: JSON.stringify(action.value),
        sortOrder: i,
      })),
    });
  }
  // The Movie run the header line points at, in the audit trail.
  await db.auditLog.create({
    data: {
      organizationId: org.id,
      actorId: user.id,
      actorName: 'SensorGrid Operator',
      action: 'scene.apply',
      targetType: 'SCENE',
      targetId: 'scene-movie',
      targetName: 'Movie',
      metadata: JSON.stringify({ source: 'manual', seeded: true }),
      createdAt: dhakaInstant(1, 22, 4),
    },
  });

  console.log('Seed complete.');
  console.log(`  Organization: ${org.name} (${org.slug})`);
  console.log(`  User: ${user.email}`);
  console.log('  Members: 4 (owner + admin/engineer/viewer) · 1 pending invitation');
  console.log(`  Locations: ${LOCATIONS.length}`);
  console.log(`  Devices: ${DEVICES.length}`);
  console.log('  Developer: 3 API keys (masked) · 2 webhooks · 3 deliveries');
  console.log('  Reports: 3 saved schedules · 2 logged exports · hourly/daily aggregates');
  console.log('  Scenes: Morning/Movie/Bedtime/Away with twin-key actions');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
