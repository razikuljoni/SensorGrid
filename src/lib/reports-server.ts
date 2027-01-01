import { db } from '@/lib/db';
import type { Actor } from '@/lib/actor';
import {
  aggregateReadings,
  canManageReports,
  clampRangeDays,
  exportFilename,
  isReportKind,
  isReportSchedule,
  nextRunAt,
  normalizeFormat,
  parseRecipients,
  parseScheduleTime,
  rangeLabel,
  scheduleLabel,
  summarizeEnergy,
  toCsv,
  usesAggregates,
  type ReportFormat,
  type ReportKind,
  type ReportSchedule,
} from '@/lib/reports';
import type { ReportConfigDTO, ReportExportDTO, ReportsResponseDTO } from '@/lib/types';
import { resolveTariff } from '@/lib/energy-server';

// ─── Reports server engine ───────────────────────────────────────────────────
// Export generation (telemetry raw/hourly-aggregate, alerts, energy, fleet),
// the TelemetryAggregate writer/backfill, saved-config CRUD validation and
// the scheduled-run processor behind /api/reports/cron.
//
// Honesty rules: a scheduled run generates the file, logs a ReportExport and
// posts an in-app notification. No email is sent — there is no mail provider
// configured — and lastRunNote says exactly that.

export const MAX_EXPORT_ROWS = 100_000;
const AGGREGATE_BACKFILL_MAX_DAYS = 92;

export function defaultEnergyRate(): number {
  const fromEnv = Number(process.env.ENERGY_RATE_PER_KWH);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 0.15;
}

export function emailConfigured(): boolean {
  // No mail transport exists in this codebase yet (Settings shows SMTP as
  // "Not configured"). When one lands, flip this to check its env vars.
  return false;
}

export function cronConfigured(): boolean {
  return Boolean(process.env.CRON_SECRET);
}

// ─── DTOs ────────────────────────────────────────────────────────────────────

type ConfigRow = Awaited<ReturnType<typeof db.reportConfig.findFirstOrThrow>> & {
  device?: { name: string } | null;
};
type ExportRow = Awaited<ReturnType<typeof db.reportExport.findFirstOrThrow>> & {
  config?: { name: string } | null;
};

function safeRecipients(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function toReportConfigDTO(row: ConfigRow): ReportConfigDTO {
  const schedule = (isReportSchedule(row.schedule) ? row.schedule : 'none') as ReportSchedule;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    kind: (isReportKind(row.kind) ? row.kind : 'telemetry') as ReportKind,
    format: row.format === 'json' ? 'json' : 'csv',
    rangeDays: row.rangeDays,
    deviceId: row.deviceId,
    deviceName: row.device?.name ?? null,
    energyRate: row.energyRate,
    schedule,
    scheduleTime: row.scheduleTime,
    scheduleDay: row.scheduleDay,
    scheduleLabel: scheduleLabel({
      schedule,
      scheduleTime: row.scheduleTime,
      scheduleDay: row.scheduleDay,
    }),
    recipients: safeRecipients(row.recipients),
    enabled: row.enabled,
    lastRunAt: row.lastRunAt?.toISOString() ?? null,
    nextRunAt: row.nextRunAt?.toISOString() ?? null,
    lastRunNote: row.lastRunNote,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toReportExportDTO(row: ExportRow): ReportExportDTO {
  return {
    id: row.id,
    configId: row.configId,
    configName: row.config?.name ?? null,
    kind: (isReportKind(row.kind) ? row.kind : 'telemetry') as ReportKind,
    format: row.format === 'json' ? 'json' : 'csv',
    filename: row.filename,
    rangeLabel: row.rangeLabel,
    rangeStart: row.rangeStart.toISOString(),
    rangeEnd: row.rangeEnd.toISOString(),
    deviceName: row.deviceName,
    rowCount: row.rowCount,
    byteSize: row.byteSize,
    source: (['manual', 'scheduled', 'run-now'].includes(row.source)
      ? row.source
      : 'manual') as ReportExportDTO['source'],
    status: row.status === 'FAILED' ? 'FAILED' : 'COMPLETED',
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function loadReportsResponse(actor: Actor): Promise<ReportsResponseDTO> {
  const orgId = actor.organizationId;
  const [org, devices, configs, exports, hourBuckets, latestBucket] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: orgId } }),
    db.device.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, sensors: { select: { key: true } } },
      orderBy: { name: 'asc' },
    }),
    db.reportConfig.findMany({
      where: { organizationId: orgId },
      include: { device: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.reportExport.findMany({
      where: { organizationId: orgId },
      include: { config: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    db.telemetryAggregate.count({
      where: { bucket: 'hour', deviceId: { in: await orgDeviceIds(orgId) } },
    }),
    db.telemetryAggregate.findFirst({
      where: { bucket: 'hour', deviceId: { in: await orgDeviceIds(orgId) } },
      orderBy: { bucketStart: 'desc' },
      select: { bucketStart: true },
    }),
  ]);

  return {
    organization: { id: org.id, name: org.name, slug: org.slug },
    actor: { userId: actor.userId, role: actor.role, canManage: canManageReports(actor.role) },
    devices: devices.map((d) => ({
      id: d.id,
      name: d.name,
      hasPowerSensor: d.sensors.some((s) => s.key === 'power'),
    })),
    configs: configs.map(toReportConfigDTO),
    exports: exports.map(toReportExportDTO),
    delivery: { emailConfigured: emailConfigured(), cronConfigured: cronConfigured() },
    aggregates: {
      hourBuckets,
      latestBucketStart: latestBucket?.bucketStart.toISOString() ?? null,
    },
    // The org tariff (Energy screen) is the workspace rate; env/default
    // only apply until one is saved.
    defaultEnergyRate: resolveTariff(org).tariffPerKwh,
  };
}

async function orgDeviceIds(orgId: string): Promise<string[]> {
  const devices = await db.device.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  return devices.map((d) => d.id);
}

// ─── TelemetryAggregate writer / backfill ────────────────────────────────────

/**
 * (Re)build hour+day aggregates for the org's devices over [from, to).
 * Idempotent: buckets are upserted on their unique key, so re-running after
 * late-arriving telemetry corrects the bucket. Bounded to 92 days per call
 * and processed day-by-day so memory stays flat on long backfills.
 */
export async function backfillAggregates(
  orgId: string,
  from: Date,
  to: Date
): Promise<{ buckets: number; readings: number }> {
  const deviceIds = await orgDeviceIds(orgId);
  if (deviceIds.length === 0) return { buckets: 0, readings: 0 };

  const maxSpanMs = AGGREGATE_BACKFILL_MAX_DAYS * 86_400_000;
  const start = new Date(Math.max(from.getTime(), to.getTime() - maxSpanMs));

  let buckets = 0;
  let readings = 0;
  for (let dayStart = start.getTime(); dayStart < to.getTime(); dayStart += 86_400_000) {
    const chunkFrom = new Date(dayStart);
    const chunkTo = new Date(Math.min(dayStart + 86_400_000, to.getTime()));
    const rows = await db.telemetry.findMany({
      where: {
        deviceId: { in: deviceIds },
        timestamp: { gte: chunkFrom, lt: chunkTo },
      },
      select: { deviceId: true, sensorKey: true, value: true, timestamp: true },
      orderBy: { timestamp: 'asc' },
    });
    readings += rows.length;
    const grouped = aggregateReadings(rows);
    for (const bucket of grouped) {
      await db.telemetryAggregate.upsert({
        where: {
          deviceId_sensorKey_bucket_bucketStart: {
            deviceId: bucket.deviceId,
            sensorKey: bucket.sensorKey,
            bucket: bucket.bucket,
            bucketStart: bucket.bucketStart,
          },
        },
        update: { avg: bucket.avg, min: bucket.min, max: bucket.max, count: bucket.count },
        create: bucket,
      });
      buckets += 1;
    }
  }
  return { buckets, readings };
}

// ─── Export generation ───────────────────────────────────────────────────────

export interface ExportParams {
  kind: ReportKind;
  format: ReportFormat;
  rangeStart: Date;
  rangeEnd: Date;
  deviceId: string | null;
  energyRate: number | null;
}

export interface GeneratedExport {
  filename: string;
  contentType: string;
  body: string;
  rowCount: number;
  truncated: boolean;
  deviceName: string | null;
}

async function resolveDevice(orgId: string, deviceId: string | null) {
  if (!deviceId) return null;
  return db.device.findFirst({
    where: { id: deviceId, organizationId: orgId },
    select: { id: true, name: true },
  });
}

export async function generateExport(
  orgId: string,
  params: ExportParams
): Promise<GeneratedExport> {
  const format = normalizeFormat(params.kind, params.format);
  const filename = exportFilename(params.kind, format, params.rangeStart, params.rangeEnd);
  const device = await resolveDevice(orgId, params.deviceId);
  if (params.deviceId && !device) {
    throw new Error('Device not found in this organization');
  }
  const deviceIds = device ? [device.id] : await orgDeviceIds(orgId);
  const deviceNames = new Map(
    (
      await db.device.findMany({
        where: { id: { in: deviceIds } },
        select: { id: true, name: true },
      })
    ).map((d) => [d.id, d.name])
  );

  let headers: string[] = [];
  let rows: Array<Array<unknown>> = [];
  let records: Array<Record<string, unknown>> = [];
  let truncated = false;

  if (params.kind === 'telemetry') {
    const rangeDays = (params.rangeEnd.getTime() - params.rangeStart.getTime()) / 86_400_000;
    if (usesAggregates('telemetry', rangeDays)) {
      // Long range → hourly aggregates. Backfill first so the export never
      // silently reads an empty/stale aggregate table.
      await backfillAggregates(orgId, params.rangeStart, params.rangeEnd);
      const aggregates = await db.telemetryAggregate.findMany({
        where: {
          deviceId: { in: deviceIds },
          bucket: 'hour',
          bucketStart: { gte: params.rangeStart, lt: params.rangeEnd },
        },
        orderBy: [{ bucketStart: 'asc' }, { deviceId: 'asc' }, { sensorKey: 'asc' }],
        take: MAX_EXPORT_ROWS + 1,
      });
      truncated = aggregates.length > MAX_EXPORT_ROWS;
      const kept = aggregates.slice(0, MAX_EXPORT_ROWS);
      headers = [
        'bucket_start_utc',
        'device_id',
        'device_name',
        'sensor',
        'avg',
        'min',
        'max',
        'samples',
      ];
      records = kept.map((a) => ({
        bucket_start_utc: a.bucketStart.toISOString(),
        device_id: a.deviceId,
        device_name: deviceNames.get(a.deviceId) ?? '',
        sensor: a.sensorKey,
        avg: a.avg,
        min: a.min,
        max: a.max,
        samples: a.count,
      }));
    } else {
      const readings = await db.telemetry.findMany({
        where: {
          deviceId: { in: deviceIds },
          timestamp: { gte: params.rangeStart, lt: params.rangeEnd },
        },
        orderBy: [{ timestamp: 'asc' }, { deviceId: 'asc' }, { sensorKey: 'asc' }],
        take: MAX_EXPORT_ROWS + 1,
      });
      truncated = readings.length > MAX_EXPORT_ROWS;
      const kept = readings.slice(0, MAX_EXPORT_ROWS);
      headers = ['timestamp_utc', 'device_id', 'device_name', 'sensor', 'value', 'unit', 'quality'];
      records = kept.map((r) => ({
        timestamp_utc: r.timestamp.toISOString(),
        device_id: r.deviceId,
        device_name: deviceNames.get(r.deviceId) ?? '',
        sensor: r.sensorKey,
        value: r.value,
        unit: r.unit,
        quality: r.quality,
      }));
    }
  } else if (params.kind === 'alerts') {
    const events = await db.alertEvent.findMany({
      where: {
        organizationId: orgId,
        triggeredAt: { gte: params.rangeStart, lt: params.rangeEnd },
        ...(device ? { deviceId: device.id } : {}),
      },
      include: { device: { select: { name: true } } },
      orderBy: { triggeredAt: 'asc' },
      take: MAX_EXPORT_ROWS + 1,
    });
    truncated = events.length > MAX_EXPORT_ROWS;
    const kept = events.slice(0, MAX_EXPORT_ROWS);
    headers = [
      'triggered_at_utc',
      'acknowledged_at_utc',
      'resolved_at_utc',
      'duration_minutes',
      'status',
      'severity',
      'rule',
      'device_id',
      'device_name',
      'acknowledged_by',
      'message',
    ];
    records = kept.map((e) => ({
      triggered_at_utc: e.triggeredAt.toISOString(),
      acknowledged_at_utc: e.acknowledgedAt?.toISOString() ?? '',
      resolved_at_utc: e.resolvedAt?.toISOString() ?? '',
      duration_minutes: e.resolvedAt
        ? Math.round(((e.resolvedAt.getTime() - e.triggeredAt.getTime()) / 60_000) * 10) / 10
        : '',
      status: e.status,
      severity: e.severity,
      rule: e.ruleName,
      device_id: e.deviceId ?? '',
      device_name: e.device?.name ?? '',
      acknowledged_by: e.acknowledgedBy ?? '',
      message: e.message,
    }));
  } else if (params.kind === 'energy') {
    // Rate precedence: explicit export/config rate, then the saved org
    // tariff (Energy screen), then ENERGY_RATE_PER_KWH / default.
    const org = await db.organization.findUnique({
      where: { id: orgId },
      select: { energyTariffPerKwh: true, energyCurrency: true, timezone: true },
    });
    const rate =
      params.energyRate ?? (org ? resolveTariff(org).tariffPerKwh : defaultEnergyRate());
    const powerDevices = await db.device.findMany({
      where: {
        id: { in: deviceIds },
        sensors: { some: { key: 'power' } },
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    headers = [
      'device_id',
      'device_name',
      'range_start_utc',
      'range_end_utc',
      'kwh',
      'avg_watts',
      'peak_watts',
      'samples',
      'covered_hours',
      'rate_per_kwh',
      'estimated_cost',
    ];
    for (const powerDevice of powerDevices) {
      const samples = await db.telemetry.findMany({
        where: {
          deviceId: powerDevice.id,
          sensorKey: 'power',
          timestamp: { gte: params.rangeStart, lt: params.rangeEnd },
        },
        select: { timestamp: true, value: true },
        orderBy: { timestamp: 'asc' },
        take: MAX_EXPORT_ROWS,
      });
      const summary = summarizeEnergy(
        samples.map((s) => ({ timestamp: s.timestamp, watts: s.value }))
      );
      records.push({
        device_id: powerDevice.id,
        device_name: powerDevice.name,
        range_start_utc: params.rangeStart.toISOString(),
        range_end_utc: params.rangeEnd.toISOString(),
        kwh: summary.kwh,
        avg_watts: summary.avgWatts,
        peak_watts: summary.peakWatts,
        samples: summary.samples,
        covered_hours: summary.coveredHours,
        rate_per_kwh: rate,
        estimated_cost: Math.round(summary.kwh * rate * 100) / 100,
      });
    }
  } else {
    // fleet — current snapshot per device + alert count inside the window
    const devices = await db.device.findMany({
      where: { id: { in: deviceIds } },
      include: { location: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
    headers = [
      'device_id',
      'device_name',
      'location',
      'status',
      'health',
      'battery_percent',
      'signal_dbm',
      'last_seen_utc',
      'alerts_in_range',
      'open_alerts',
    ];
    for (const d of devices) {
      const [alertsInRange, openAlerts] = await Promise.all([
        db.alertEvent.count({
          where: {
            deviceId: d.id,
            triggeredAt: { gte: params.rangeStart, lt: params.rangeEnd },
          },
        }),
        db.alertEvent.count({
          where: { deviceId: d.id, status: { in: ['TRIGGERED', 'ACKNOWLEDGED'] } },
        }),
      ]);
      records.push({
        device_id: d.id,
        device_name: d.name,
        location: d.location?.name ?? '',
        status: d.status,
        health: d.health,
        battery_percent: d.battery ?? '',
        signal_dbm: d.signal ?? '',
        last_seen_utc: d.lastSeen?.toISOString() ?? '',
        alerts_in_range: alertsInRange,
        open_alerts: openAlerts,
      });
    }
  }

  rows = records.map((record) => headers.map((h) => record[h]));
  const body =
    format === 'json'
      ? JSON.stringify(
          {
            kind: params.kind,
            generatedAt: new Date().toISOString(),
            rangeStart: params.rangeStart.toISOString(),
            rangeEnd: params.rangeEnd.toISOString(),
            deviceId: params.deviceId,
            rowCount: records.length,
            truncated,
            rows: records,
          },
          null,
          2
        ) + '\n'
      : toCsv(headers, rows);

  return {
    filename,
    contentType: format === 'json' ? 'application/json' : 'text/csv; charset=utf-8',
    body,
    rowCount: records.length,
    truncated,
    deviceName: device?.name ?? null,
  };
}

/** Generate + log a ReportExport. Returns the generated file and log row. */
export async function runExport(
  actor: { organizationId: string; userId: string | null },
  params: ExportParams & {
    rangeDays: number;
    source: 'manual' | 'scheduled' | 'run-now';
    configId?: string | null;
  }
): Promise<{ generated: GeneratedExport; exportId: string }> {
  const generated = await generateExport(actor.organizationId, params);
  const row = await db.reportExport.create({
    data: {
      organizationId: actor.organizationId,
      configId: params.configId ?? null,
      createdById: actor.userId,
      kind: params.kind,
      format: normalizeFormat(params.kind, params.format),
      filename: generated.filename,
      rangeLabel: rangeLabel(params.rangeDays),
      rangeStart: params.rangeStart,
      rangeEnd: params.rangeEnd,
      deviceId: params.deviceId,
      deviceName: generated.deviceName,
      energyRate: params.energyRate,
      rowCount: generated.rowCount,
      byteSize: Buffer.byteLength(generated.body, 'utf8'),
      source: params.source,
      status: 'COMPLETED',
    },
  });
  return { generated, exportId: row.id };
}

export function downloadResponse(generated: GeneratedExport, exportId?: string): Response {
  return new Response(generated.body, {
    headers: {
      'Content-Type': generated.contentType,
      'Content-Disposition': `attachment; filename="${generated.filename}"`,
      'Cache-Control': 'no-store',
      'X-Report-Rows': String(generated.rowCount),
      'X-Report-Truncated': generated.truncated ? 'true' : 'false',
      ...(exportId ? { 'X-Report-Export-Id': exportId } : {}),
    },
  });
}

// ─── Saved config validation ─────────────────────────────────────────────────

export interface ConfigInput {
  name: string;
  description: string | null;
  kind: ReportKind;
  format: ReportFormat;
  rangeDays: number;
  deviceId: string | null;
  energyRate: number | null;
  schedule: ReportSchedule;
  scheduleTime: string;
  scheduleDay: number | null;
  recipients: string[];
  enabled: boolean;
}

export function validateConfigInput(
  body: Record<string, unknown>
): { input: ConfigInput } | { error: string } {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 120) return { error: 'Report name is required (max 120 characters)' };
  if (!isReportKind(body.kind)) return { error: 'kind must be telemetry, alerts, energy or fleet' };
  const kind = body.kind;
  const schedule = isReportSchedule(body.schedule) ? body.schedule : 'none';
  const scheduleTime = typeof body.scheduleTime === 'string' ? body.scheduleTime : '08:00';
  if (schedule !== 'none' && !parseScheduleTime(scheduleTime)) {
    return { error: 'scheduleTime must be HH:MM (UTC)' };
  }
  let scheduleDay: number | null = null;
  if (schedule === 'weekly') {
    scheduleDay = Math.min(6, Math.max(0, Math.round(Number(body.scheduleDay ?? 1)) || 0));
    if (body.scheduleDay === undefined) scheduleDay = 1;
  } else if (schedule === 'monthly') {
    scheduleDay = Math.min(28, Math.max(1, Math.round(Number(body.scheduleDay ?? 1)) || 1));
  }
  const { recipients, error: recipientError } = parseRecipients(body.recipients ?? []);
  if (recipientError) return { error: recipientError };
  if (schedule !== 'none' && recipients.length === 0) {
    return { error: 'A scheduled report needs at least one recipient' };
  }
  const energyRateRaw =
    body.energyRate === null || body.energyRate === undefined || body.energyRate === ''
      ? null
      : Number(body.energyRate);
  if (energyRateRaw !== null && (!Number.isFinite(energyRateRaw) || energyRateRaw < 0)) {
    return { error: 'energyRate must be a non-negative number' };
  }
  return {
    input: {
      name,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 300)
          : null,
      kind,
      format: normalizeFormat(kind, body.format),
      rangeDays: clampRangeDays(body.rangeDays, 7),
      deviceId: typeof body.deviceId === 'string' && body.deviceId ? body.deviceId : null,
      energyRate: energyRateRaw,
      schedule,
      scheduleTime,
      scheduleDay,
      recipients,
      enabled: body.enabled !== false,
    },
  };
}

export function configNextRun(input: ConfigInput, from = new Date()): Date | null {
  if (!input.enabled) return null;
  return nextRunAt(
    { schedule: input.schedule, scheduleTime: input.scheduleTime, scheduleDay: input.scheduleDay },
    from
  );
}

// ─── Scheduled runs (cron) ───────────────────────────────────────────────────

export interface CronRunResult {
  configId: string;
  name: string;
  status: 'COMPLETED' | 'FAILED';
  exportId?: string;
  rowCount?: number;
  error?: string;
}

/**
 * Run every due scheduled config across all organizations (cron is a
 * platform job, not org-scoped), then refresh recent aggregates so the next
 * long-range export is warm. Each run logs its export and posts an in-app
 * notification; recipients are named in the note but no email is sent.
 */
export async function runDueReports(now = new Date()): Promise<{
  ran: CronRunResult[];
  aggregates: { buckets: number; readings: number };
}> {
  const due = await db.reportConfig.findMany({
    where: { enabled: true, schedule: { not: 'none' }, nextRunAt: { lte: now } },
    orderBy: { nextRunAt: 'asc' },
    take: 50,
  });

  const ran: CronRunResult[] = [];
  for (const config of due) {
    const kind = (isReportKind(config.kind) ? config.kind : 'telemetry') as ReportKind;
    const rangeEnd = now;
    const rangeStart = new Date(now.getTime() - config.rangeDays * 86_400_000);
    const recipients = safeRecipients(config.recipients);
    try {
      const { generated, exportId } = await runExport(
        { organizationId: config.organizationId, userId: config.createdById },
        {
          kind,
          format: config.format === 'json' ? 'json' : 'csv',
          rangeStart,
          rangeEnd,
          deviceId: config.deviceId,
          energyRate: config.energyRate,
          rangeDays: config.rangeDays,
          source: 'scheduled',
          configId: config.id,
        }
      );
      const note = emailConfigured()
        ? `Emailed to ${recipients.join(', ')}`
        : `Export ready in Reports · email not sent (no mail provider configured) · recipients: ${recipients.join(', ') || 'none'}`;
      await db.reportConfig.update({
        where: { id: config.id },
        data: {
          lastRunAt: now,
          lastRunNote: note,
          nextRunAt: nextRunAt(
            {
              schedule: config.schedule as ReportSchedule,
              scheduleTime: config.scheduleTime,
              scheduleDay: config.scheduleDay,
            },
            now
          ),
        },
      });
      await db.notification.create({
        data: {
          organizationId: config.organizationId,
          userId: config.createdById,
          category: 'SYSTEM',
          title: `Report ready: ${config.name}`,
          message: `${generated.filename} (${generated.rowCount} rows) is in Reports → Recent exports. Email delivery is not configured, so nothing was emailed.`,
          metadata: JSON.stringify({ reportConfigId: config.id, reportExportId: exportId }),
        },
      });
      ran.push({
        configId: config.id,
        name: config.name,
        status: 'COMPLETED',
        exportId,
        rowCount: generated.rowCount,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      await db.reportExport.create({
        data: {
          organizationId: config.organizationId,
          configId: config.id,
          createdById: config.createdById,
          kind,
          format: normalizeFormat(kind, config.format),
          filename: exportFilename(
            kind,
            normalizeFormat(kind, config.format),
            rangeStart,
            rangeEnd
          ),
          rangeLabel: rangeLabel(config.rangeDays),
          rangeStart,
          rangeEnd,
          deviceId: config.deviceId,
          energyRate: config.energyRate,
          source: 'scheduled',
          status: 'FAILED',
          error: message,
        },
      });
      await db.reportConfig.update({
        where: { id: config.id },
        data: {
          lastRunAt: now,
          lastRunNote: `Failed: ${message}`,
          nextRunAt: nextRunAt(
            {
              schedule: config.schedule as ReportSchedule,
              scheduleTime: config.scheduleTime,
              scheduleDay: config.scheduleDay,
            },
            now
          ),
        },
      });
      ran.push({ configId: config.id, name: config.name, status: 'FAILED', error: message });
    }
  }

  // Keep the last 48h of aggregates fresh for every org with devices.
  const orgs = await db.organization.findMany({ select: { id: true } });
  let buckets = 0;
  let readings = 0;
  for (const org of orgs) {
    const result = await backfillAggregates(org.id, new Date(now.getTime() - 48 * 3_600_000), now);
    buckets += result.buckets;
    readings += result.readings;
  }

  return { ran, aggregates: { buckets, readings } };
}
