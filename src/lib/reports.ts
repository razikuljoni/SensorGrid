import type { OrgRole } from '@/lib/types';
import { isValidEmail, normalizeEmail, roleAtLeast } from '@/lib/roles';

// ─── Reports & exports: pure helpers ─────────────────────────────────────────
// Client-safe (no db, no node imports): the Reports screen and the API share
// range presets, schedule maths, CSV encoding and the RBAC rules, so the UI
// can never offer an action the server would reject.

export type ReportKind = 'telemetry' | 'alerts' | 'energy' | 'fleet';
export type ReportFormat = 'csv' | 'json';
export type ReportSchedule = 'none' | 'daily' | 'weekly' | 'monthly';

export const REPORT_KINDS: ReportKind[] = ['telemetry', 'alerts', 'energy', 'fleet'];

export const REPORT_KIND_LABEL: Record<ReportKind, string> = {
  telemetry: 'Telemetry export',
  alerts: 'Alert history',
  energy: 'Energy summary',
  fleet: 'Fleet health',
};

export function isReportKind(value: unknown): value is ReportKind {
  return typeof value === 'string' && (REPORT_KINDS as string[]).includes(value);
}

export function isReportSchedule(value: unknown): value is ReportSchedule {
  return value === 'none' || value === 'daily' || value === 'weekly' || value === 'monthly';
}

/** Energy is a per-device summary table — CSV only, no JSON variant. */
export function normalizeFormat(kind: ReportKind, format: unknown): ReportFormat {
  if (kind === 'energy') return 'csv';
  return format === 'json' ? 'json' : 'csv';
}

// ─── RBAC ────────────────────────────────────────────────────────────────────
// Matches the Members role matrix: VIEWER is "read-only dashboards &
// reports", so viewing and downloading exports is open to every member.
// Creating/pausing/deleting a schedule (and run-now) changes workspace
// state, so it requires ENGINEER.

export function canExportReports(role: OrgRole): boolean {
  return roleAtLeast(role, 'VIEWER');
}

export function canManageReports(role: OrgRole): boolean {
  return roleAtLeast(role, 'ENGINEER');
}

// ─── Ranges ──────────────────────────────────────────────────────────────────

export interface RangePreset {
  id: string;
  label: string;
  days: number;
}

export const RANGE_PRESETS: RangePreset[] = [
  { id: '24h', label: 'Last 24 hours', days: 1 },
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
];

export const MAX_RANGE_DAYS = 366;

export function clampRangeDays(days: unknown, fallback = 7): number {
  const n = typeof days === 'number' ? days : Number(days);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_RANGE_DAYS, Math.max(1, Math.round(n)));
}

export function rangeLabel(days: number): string {
  if (days === 1) return '24 hours';
  return `${days} days`;
}

/**
 * Telemetry ranges longer than this read hourly TelemetryAggregate rows
 * instead of raw readings (the design's "hourly aggregates for long ranges").
 */
export const AGGREGATE_RANGE_THRESHOLD_DAYS = 2;

export function usesAggregates(kind: ReportKind, rangeDays: number): boolean {
  return kind === 'telemetry' && rangeDays > AGGREGATE_RANGE_THRESHOLD_DAYS;
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

/** RFC 4180 field encoding, plus spreadsheet formula-injection guard. */
export function csvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  // A leading =, +, -, @, tab or CR can be interpreted as a formula by
  // spreadsheet apps when the CSV is opened — neutralise with an apostrophe.
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvField).join(',')];
  for (const row of rows) lines.push(row.map(csvField).join(','));
  return lines.join('\r\n') + '\r\n';
}

export function exportFilename(
  kind: ReportKind,
  format: ReportFormat,
  start: Date,
  end: Date
): string {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return `${kind}-${day(start)}_${day(end)}.${format}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Recipients ──────────────────────────────────────────────────────────────

export function parseRecipients(value: unknown): { recipients: string[]; error: string | null } {
  const raw: string[] = Array.isArray(value)
    ? value.map((v) => String(v))
    : typeof value === 'string'
      ? value.split(/[,\n;]/)
      : [];
  const recipients = [...new Set(raw.map(normalizeEmail).filter(Boolean))];
  if (recipients.length > 10) return { recipients, error: 'At most 10 recipients per report' };
  const invalid = recipients.find((r) => !isValidEmail(r));
  if (invalid) return { recipients, error: `Invalid recipient email: ${invalid}` };
  return { recipients, error: null };
}

// ─── Scheduling ──────────────────────────────────────────────────────────────
// Schedule times are interpreted in UTC (labelled as such in the UI) — the
// workspace has no per-org timezone setting yet, and silently using the
// server's local zone would drift between deployments.

export function parseScheduleTime(value: unknown): { hour: number; minute: number } | null {
  if (typeof value !== 'string') return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export interface ScheduleSpec {
  schedule: ReportSchedule;
  scheduleTime: string; // HH:MM UTC
  scheduleDay: number | null; // weekly 0=Sun..6=Sat · monthly 1..28
}

/** Next run strictly after `from`, or null for unscheduled reports. */
export function nextRunAt(spec: ScheduleSpec, from = new Date()): Date | null {
  if (spec.schedule === 'none') return null;
  const time = parseScheduleTime(spec.scheduleTime) ?? { hour: 8, minute: 0 };
  const at = (base: Date) => {
    const d = new Date(base);
    d.setUTCHours(time.hour, time.minute, 0, 0);
    return d;
  };

  if (spec.schedule === 'daily') {
    const today = at(from);
    if (today.getTime() > from.getTime()) return today;
    const tomorrow = new Date(from.getTime() + 86_400_000);
    return at(tomorrow);
  }

  if (spec.schedule === 'weekly') {
    const targetDay = Math.min(6, Math.max(0, spec.scheduleDay ?? 1));
    for (let add = 0; add <= 7; add++) {
      const candidate = at(new Date(from.getTime() + add * 86_400_000));
      if (candidate.getUTCDay() === targetDay && candidate.getTime() > from.getTime()) {
        return candidate;
      }
    }
    return null;
  }

  // monthly — day clamped to 28 so every month has the date
  const targetDay = Math.min(28, Math.max(1, spec.scheduleDay ?? 1));
  for (let addMonths = 0; addMonths <= 1; addMonths++) {
    const base = new Date(
      Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + addMonths, targetDay)
    );
    const candidate = at(base);
    if (candidate.getTime() > from.getTime()) return candidate;
  }
  return null;
}

const WEEKDAY_LABEL = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
];

export function scheduleLabel(spec: ScheduleSpec): string {
  if (spec.schedule === 'none') return 'Manual only';
  if (spec.schedule === 'daily') return `Daily ${spec.scheduleTime} UTC`;
  if (spec.schedule === 'weekly') {
    const day = WEEKDAY_LABEL[Math.min(6, Math.max(0, spec.scheduleDay ?? 1))];
    return `${day} ${spec.scheduleTime} UTC`;
  }
  const day = Math.min(28, Math.max(1, spec.scheduleDay ?? 1));
  const suffix = day === 1 ? '1st' : day === 2 ? '2nd' : day === 3 ? '3rd' : `${day}th`;
  return `${suffix} of month ${spec.scheduleTime} UTC`;
}

// ─── Energy maths ────────────────────────────────────────────────────────────

export interface PowerSample {
  timestamp: Date;
  watts: number;
}

export interface EnergySummary {
  kwh: number;
  avgWatts: number;
  peakWatts: number;
  samples: number;
  /** Hours actually covered by samples (first→last), for honesty in the CSV. */
  coveredHours: number;
}

/**
 * Trapezoidal integration of instantaneous power (W) over time → kWh.
 * Gaps longer than `maxGapMinutes` are not integrated across (a device that
 * was offline for a day did not draw the interpolated load), so the result
 * is a lower bound and `coveredHours` says how much of the window it spans.
 */
export interface PowerSegment {
  start: Date;
  end: Date;
  startWatts: number;
  endWatts: number;
}

/**
 * Consecutive-sample segments that may be integrated across: gaps longer
 * than `maxGapMinutes` (device offline) and non-positive gaps are dropped.
 * This is the shared core of every energy number in SensorGrid — the
 * Reports energy export (summarizeEnergy below) and the Energy screen
 * (window-clipped integration in src/lib/energy.ts) both build on it, so
 * the two can never disagree about what a gap means.
 */
export function powerSegments(samples: PowerSample[], maxGapMinutes = 120): PowerSegment[] {
  const sorted = [...samples].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const segments: PowerSegment[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const gapMs = sorted[i].timestamp.getTime() - sorted[i - 1].timestamp.getTime();
    if (gapMs <= 0 || gapMs > maxGapMinutes * 60_000) continue;
    segments.push({
      start: sorted[i - 1].timestamp,
      end: sorted[i].timestamp,
      startWatts: sorted[i - 1].watts,
      endWatts: sorted[i].watts,
    });
  }
  return segments;
}

export function summarizeEnergy(samples: PowerSample[], maxGapMinutes = 120): EnergySummary {
  if (samples.length === 0) {
    return { kwh: 0, avgWatts: 0, peakWatts: 0, samples: 0, coveredHours: 0 };
  }
  let wattHours = 0;
  let coveredMs = 0;
  for (const segment of powerSegments(samples, maxGapMinutes)) {
    const gapMs = segment.end.getTime() - segment.start.getTime();
    wattHours += ((segment.startWatts + segment.endWatts) / 2) * (gapMs / 3_600_000);
    coveredMs += gapMs;
  }
  const peak = Math.max(...samples.map((s) => s.watts));
  const sum = samples.reduce((total, s) => total + s.watts, 0);
  return {
    kwh: Math.round((wattHours / 1000) * 1000) / 1000,
    avgWatts: Math.round((sum / samples.length) * 10) / 10,
    peakWatts: Math.round(peak * 10) / 10,
    samples: samples.length,
    coveredHours: Math.round((coveredMs / 3_600_000) * 10) / 10,
  };
}

// ─── Aggregates ──────────────────────────────────────────────────────────────

export interface AggregateBucket {
  deviceId: string;
  sensorKey: string;
  bucket: 'hour' | 'day';
  bucketStart: Date;
  avg: number;
  min: number;
  max: number;
  count: number;
}

/** Floor a timestamp to its UTC hour/day bucket start. */
export function bucketStart(timestamp: Date, bucket: 'hour' | 'day'): Date {
  const d = new Date(timestamp);
  if (bucket === 'hour') d.setUTCMinutes(0, 0, 0);
  else d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** Group raw readings into hour+day aggregate buckets (pure; writer upserts). */
export function aggregateReadings(
  readings: Array<{ deviceId: string; sensorKey: string; value: number; timestamp: Date }>
): AggregateBucket[] {
  const groups = new Map<string, { bucket: AggregateBucket; sum: number }>();
  for (const reading of readings) {
    for (const bucket of ['hour', 'day'] as const) {
      const start = bucketStart(reading.timestamp, bucket);
      const key = `${reading.deviceId}|${reading.sensorKey}|${bucket}|${start.toISOString()}`;
      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          bucket: {
            deviceId: reading.deviceId,
            sensorKey: reading.sensorKey,
            bucket,
            bucketStart: start,
            avg: reading.value,
            min: reading.value,
            max: reading.value,
            count: 1,
          },
          sum: reading.value,
        });
      } else {
        existing.sum += reading.value;
        existing.bucket.count += 1;
        existing.bucket.min = Math.min(existing.bucket.min, reading.value);
        existing.bucket.max = Math.max(existing.bucket.max, reading.value);
        existing.bucket.avg = existing.sum / existing.bucket.count;
      }
    }
  }
  return [...groups.values()].map((g) => ({
    ...g.bucket,
    avg: Math.round(g.bucket.avg * 1000) / 1000,
  }));
}
