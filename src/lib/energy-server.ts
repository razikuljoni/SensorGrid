import { db } from '@/lib/db';
import type { Actor } from '@/lib/actor';
import {
  canEditTariff,
  changePercent,
  coveragePercent,
  energyWindow,
  integrateWindow,
  isEnergyCurrency,
  isValidTimezone,
  LIVE_FRESH_MS,
  type EnergyCurrency,
  type EnergyRange,
} from '@/lib/energy';
import type { DeviceStatus, EnergyResponseDTO, EnergyTariffDTO } from '@/lib/types';

// ─── Energy: server assembly ─────────────────────────────────────────────────
// One payload for the Energy screen: window totals (today / 7d / 30d local
// days), estimated cost at the org tariff, live draw from fresh readings,
// daily bars and the per-device breakdown. kWh is the same trapezoidal
// power integration as the Reports energy export (see src/lib/energy.ts),
// window-clipped to local-day boundaries. Org always comes from the actor,
// never a client-supplied id.
//
// Tariff resolution: Organization.energyTariffPerKwh when saved, else
// ENERGY_RATE_PER_KWH, else a built-in default (৳12.50 for BDT workspaces,
// 0.15 otherwise — matching the Reports default). The source is returned
// so the screen can label an unsaved default as such.

const MAX_POWER_SAMPLES = 200_000;

export function resolveTariff(org: {
  energyTariffPerKwh: number | null;
  energyCurrency: string;
  timezone: string;
}): EnergyTariffDTO {
  const currency: EnergyCurrency = isEnergyCurrency(org.energyCurrency)
    ? org.energyCurrency
    : 'BDT';
  const timezone = isValidTimezone(org.timezone) ? org.timezone : 'Asia/Dhaka';
  if (org.energyTariffPerKwh !== null && Number.isFinite(org.energyTariffPerKwh)) {
    return { tariffPerKwh: org.energyTariffPerKwh, currency, source: 'organization', timezone };
  }
  const fromEnv = Number(process.env.ENERGY_RATE_PER_KWH);
  if (Number.isFinite(fromEnv) && fromEnv > 0) {
    return { tariffPerKwh: fromEnv, currency, source: 'environment', timezone };
  }
  return {
    tariffPerKwh: currency === 'BDT' ? 12.5 : 0.15,
    currency,
    source: 'default',
    timezone,
  };
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const round2 = (n: number) => Math.round(n * 100) / 100;

export async function getEnergy(
  actor: Actor,
  range: EnergyRange,
  now = new Date()
): Promise<EnergyResponseDTO> {
  const organizationId = actor.organizationId;
  const [org, allDevices] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    db.device.findMany({
      where: { organizationId },
      include: { location: { select: { name: true } }, sensors: { select: { key: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);
  const tariff = resolveTariff(org);
  const window = energyWindow(range, now, tariff.timezone);
  const windowHours = (window.end.getTime() - window.start.getTime()) / 3_600_000;

  const powerDevices = allDevices.filter((d) => d.sensors.some((s) => s.key === 'power'));
  const powerDeviceIds = powerDevices.map((d) => d.id);

  // Samples from a little before the previous window so segments crossing
  // its start (and the current window's start) clip correctly. The 2h
  // segment-gap rule means anything older cannot contribute.
  const fetchFrom = new Date(window.previousStart.getTime() - 2 * 3_600_000);
  type PowerRow = { deviceId: string; timestamp: Date; value: number };
  const [samples, latest]: [PowerRow[], PowerRow[]] = await Promise.all([
    powerDeviceIds.length
      ? db.telemetry.findMany({
          where: {
            deviceId: { in: powerDeviceIds },
            sensorKey: 'power',
            timestamp: { gte: fetchFrom, lte: window.end },
          },
          select: { deviceId: true, timestamp: true, value: true },
          orderBy: [{ deviceId: 'asc' }, { timestamp: 'asc' }],
          take: MAX_POWER_SAMPLES,
        })
      : Promise.resolve([]),
    powerDeviceIds.length
      ? db.telemetry.findMany({
          where: { deviceId: { in: powerDeviceIds }, sensorKey: 'power' },
          orderBy: [{ deviceId: 'asc' }, { timestamp: 'desc' }],
          distinct: ['deviceId'],
          select: { deviceId: true, timestamp: true, value: true },
        })
      : Promise.resolve([]),
  ]);

  const samplesByDevice = new Map<string, Array<{ timestamp: Date; watts: number }>>();
  for (const row of samples) {
    const list = samplesByDevice.get(row.deviceId) ?? [];
    list.push({ timestamp: row.timestamp, watts: row.value });
    samplesByDevice.set(row.deviceId, list);
  }
  const latestByDevice = new Map(latest.map((row) => [row.deviceId, row]));

  const perDevice = powerDevices.map((device) => {
    const deviceSamples = samplesByDevice.get(device.id) ?? [];
    const current = integrateWindow(deviceSamples, window.start, window.end);
    const previous = integrateWindow(deviceSamples, window.previousStart, window.previousEnd);
    const dayKwh = window.days.map((day) => integrateWindow(deviceSamples, day.start, day.end));
    const liveRow = latestByDevice.get(device.id) ?? null;
    const liveFresh =
      liveRow !== null && now.getTime() - liveRow.timestamp.getTime() <= LIVE_FRESH_MS;
    return { device, current, previous, dayKwh, liveRow, liveFresh };
  });

  const totalKwh = round3(perDevice.reduce((sum, d) => sum + d.current.kwh, 0));
  const previousKwh = round3(perDevice.reduce((sum, d) => sum + d.previous.kwh, 0));
  const coveredHours = round2(perDevice.reduce((sum, d) => sum + d.current.coveredHours, 0));
  // Coverage is per power-device: covered device-hours over the device-hours
  // the window could have spanned.
  const coverage = coveragePercent(coveredHours, windowHours * powerDevices.length);

  const devices = perDevice
    .map(({ device, current, liveRow, liveFresh }) => ({
      id: device.id,
      name: device.name,
      status: device.status as DeviceStatus,
      locationName: device.location?.name ?? null,
      kwh: current.kwh,
      cost: round2(current.kwh * tariff.tariffPerKwh),
      sharePercent: totalKwh > 0 ? Math.round((current.kwh / totalKwh) * 1000) / 10 : 0,
      avgWatts: current.avgWatts,
      peakWatts: current.peakWatts,
      samples: current.samples,
      coveredHours: current.coveredHours,
      coveragePercent: coveragePercent(current.coveredHours, windowHours),
      liveWatts: liveRow ? round2(liveRow.value) : null,
      liveAt: liveRow?.timestamp.toISOString() ?? null,
      liveFresh,
    }))
    .sort((a, b) => b.kwh - a.kwh);

  const days = window.days.map((day, i) => {
    const kwh = round3(perDevice.reduce((sum, d) => sum + d.dayKwh[i].kwh, 0));
    const dayCovered = perDevice.reduce((sum, d) => sum + d.dayKwh[i].coveredHours, 0);
    const dayHours = (day.end.getTime() - day.start.getTime()) / 3_600_000;
    return {
      date: day.date,
      label: day.label,
      kwh,
      cost: round2(kwh * tariff.tariffPerKwh),
      isToday: day.isToday,
      coveragePercent: coveragePercent(dayCovered, dayHours * powerDevices.length),
    };
  });

  const fresh = perDevice.filter((d) => d.liveFresh && d.liveRow);
  const latestAt = latest.reduce<Date | null>(
    (max, row) => (max === null || row.timestamp > max ? row.timestamp : max),
    null
  );

  return {
    organization: { id: org.id, name: org.name, slug: org.slug },
    actor: { userId: actor.userId, role: actor.role, canEditTariff: canEditTariff(actor.role) },
    range,
    windowStart: window.start.toISOString(),
    windowEnd: window.end.toISOString(),
    tariff,
    totals: {
      kwh: totalKwh,
      cost: round2(totalKwh * tariff.tariffPerKwh),
      previousKwh,
      changePercent: changePercent(totalKwh, previousKwh),
      coveredHours,
      windowHours: round2(windowHours),
      coveragePercent: coverage,
      samples: perDevice.reduce((sum, d) => sum + d.current.samples, 0),
    },
    live: {
      watts: fresh.length
        ? round2(fresh.reduce((sum, d) => sum + (d.liveRow?.value ?? 0), 0))
        : null,
      reportingDevices: fresh.length,
      powerDevices: powerDevices.length,
      latestAt: latestAt?.toISOString() ?? null,
    },
    devices,
    excludedDevices: allDevices.length - powerDevices.length,
    totalDevices: allDevices.length,
    days,
  };
}
