import type { OrgRole } from '@/lib/types';
import { roleAtLeast } from '@/lib/roles';
import { powerSegments, type PowerSample } from '@/lib/reports';

// ─── Energy: pure helpers ────────────────────────────────────────────────────
// Client-safe (no db, no node imports): the Energy screen and the API share
// range windows, timezone day boundaries, tariff validation, money/kWh
// formatting and the RBAC rule, so the UI can never offer an edit the
// server would reject.
//
// Honesty rules, same as the Reports energy export: kWh is trapezoidal
// integration of the `power` sensor (powerSegments in src/lib/reports.ts),
// gaps over 2 hours are not integrated across, so every total is a lower
// bound and coverage % states how much of the window samples actually span.
// Devices without a power sensor are excluded — never estimated.

export type EnergyRange = 'today' | '7d' | '30d';

export const ENERGY_RANGES: EnergyRange[] = ['today', '7d', '30d'];

export const ENERGY_RANGE_LABEL: Record<EnergyRange, string> = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
};

export function isEnergyRange(value: unknown): value is EnergyRange {
  return value === 'today' || value === '7d' || value === '30d';
}

/** A power reading counts towards "live draw" only while it is this fresh. */
export const LIVE_FRESH_MS = 15 * 60_000;

// ─── RBAC ────────────────────────────────────────────────────────────────────
// Viewing energy is open to every member (VIEWER is read-only dashboards).
// The tariff is shared workspace state that reprices every cost estimate,
// so editing it requires ENGINEER (OWNER/ADMIN/ENGINEER) — the same bar as
// floorplan layout edits and scheduling reports.

export const TARIFF_EDIT_MIN_ROLE: OrgRole = 'ENGINEER';

export function canViewEnergy(role: OrgRole): boolean {
  return roleAtLeast(role, 'VIEWER');
}

export function canEditTariff(role: OrgRole): boolean {
  return roleAtLeast(role, TARIFF_EDIT_MIN_ROLE);
}

// ─── Tariff & currency ───────────────────────────────────────────────────────

export const ENERGY_CURRENCIES = ['BDT', 'USD', 'EUR', 'GBP', 'INR'] as const;
export type EnergyCurrency = (typeof ENERGY_CURRENCIES)[number];

export const CURRENCY_SYMBOL: Record<EnergyCurrency, string> = {
  BDT: '৳',
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
};

export function isEnergyCurrency(value: unknown): value is EnergyCurrency {
  return typeof value === 'string' && (ENERGY_CURRENCIES as readonly string[]).includes(value);
}

export type TariffInputResult =
  | { tariffPerKwh: number; currency: EnergyCurrency }
  | { error: string };

/** Validate a PATCH tariff body: { tariffPerKwh, currency }. */
export function validateTariffInput(body: unknown): TariffInputResult {
  if (!body || typeof body !== 'object') return { error: 'Expected { tariffPerKwh, currency }' };
  const { tariffPerKwh, currency } = body as Record<string, unknown>;
  const tariff = typeof tariffPerKwh === 'string' ? Number(tariffPerKwh) : tariffPerKwh;
  if (typeof tariff !== 'number' || !Number.isFinite(tariff)) {
    return { error: 'tariffPerKwh must be a number' };
  }
  if (tariff < 0 || tariff > 10_000) {
    return { error: 'tariffPerKwh must be between 0 and 10000' };
  }
  const normalizedCurrency = typeof currency === 'string' ? currency.toUpperCase() : currency;
  if (!isEnergyCurrency(normalizedCurrency)) {
    return { error: `currency must be one of ${ENERGY_CURRENCIES.join(', ')}` };
  }
  return {
    tariffPerKwh: Math.round(tariff * 10_000) / 10_000,
    currency: normalizedCurrency,
  };
}

// ─── Formatting ──────────────────────────────────────────────────────────────

/** 18.4 kWh · 0.42 kWh — one decimal once the number is big enough to read. */
export function formatKwh(kwh: number): string {
  if (!Number.isFinite(kwh) || kwh === 0) return '0';
  if (Math.abs(kwh) >= 10) return kwh.toFixed(1);
  if (Math.abs(kwh) >= 1) return kwh.toFixed(2).replace(/0$/, '');
  return kwh.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

/** ৳230 · ৳18.50 — whole units for large estimates, paisa/cents for small. */
export function formatMoney(amount: number, currency: EnergyCurrency): string {
  const symbol = CURRENCY_SYMBOL[currency] ?? '';
  const abs = Math.abs(amount);
  const text = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: abs >= 100 ? 0 : 2,
    maximumFractionDigits: abs >= 100 ? 0 : 2,
  }).format(amount);
  return `${symbol}${text}`;
}

/** ৳12.50/kWh — tariff always shows its decimals. */
export function formatTariff(tariffPerKwh: number, currency: EnergyCurrency): string {
  const symbol = CURRENCY_SYMBOL[currency] ?? '';
  const decimals = Number.isInteger(tariffPerKwh * 100) ? 2 : 4;
  return `${symbol}${tariffPerKwh.toFixed(decimals)}/kWh`;
}

export function formatWatts(watts: number): string {
  if (Math.abs(watts) >= 1000) return `${(watts / 1000).toFixed(2)} kW`;
  return `${Math.round(watts)} W`;
}

// ─── Timezone day boundaries ─────────────────────────────────────────────────
// "Today" and the daily bars follow the organization's timezone, not UTC
// and not the viewer's browser. Implemented with Intl only (no date lib):
// offset of a zone at an instant = (wall-clock parts read as UTC) − instant.

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function zonedParts(date: Date, timezone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

function timezoneOffsetMs(date: Date, timezone: string): number {
  const p = zonedParts(date, timezone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** UTC instant of a wall-clock time in `timezone` (iterated for DST edges). */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  timezone: string,
  hour = 0,
  minute = 0
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  let utc = guess - timezoneOffsetMs(new Date(guess), timezone);
  // Re-check with the offset at the corrected instant (DST transitions).
  utc = guess - timezoneOffsetMs(new Date(utc), timezone);
  return new Date(utc);
}

/** Local midnight at the start of the day containing `date` in `timezone`. */
export function startOfZonedDay(date: Date, timezone: string): Date {
  const p = zonedParts(date, timezone);
  return zonedTimeToUtc(p.year, p.month, p.day, timezone);
}

/** `dayStart` (a zoned midnight) shifted by whole local days. */
export function addZonedDays(dayStart: Date, timezone: string, days: number): Date {
  const p = zonedParts(dayStart, timezone);
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return zonedTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    timezone
  );
}

/** '2027-01-01' for the local day containing `date`. */
export function zonedDateKey(date: Date, timezone: string): string {
  const p = zonedParts(date, timezone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** 'Fri' for the local day containing `date`. */
export function zonedWeekdayLabel(date: Date, timezone: string): string {
  const p = zonedParts(date, timezone);
  const weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
  return WEEKDAY_SHORT[weekday];
}

// ─── Range windows ───────────────────────────────────────────────────────────

export interface EnergyDayWindow {
  /** Local date key, e.g. '2027-01-01'. */
  date: string;
  /** Short weekday, e.g. 'Fri'. */
  label: string;
  start: Date;
  /** Next local midnight, or `now` for the current (partial) day. */
  end: Date;
  isToday: boolean;
}

export interface EnergyWindow {
  range: EnergyRange;
  start: Date;
  end: Date;
  /** Equal-duration window immediately before `start`, for the comparison. */
  previousStart: Date;
  previousEnd: Date;
  days: EnergyDayWindow[];
}

/**
 * Today = local midnight → now. 7d/30d = the last 7/30 local days including
 * today (so the daily bars are calendar days and the total matches their
 * sum). The previous window is the same duration ending where this one
 * starts, so a partial today is compared like-for-like, not against a full
 * extra day.
 */
export function energyWindow(range: EnergyRange, now: Date, timezone: string): EnergyWindow {
  const tz = isValidTimezone(timezone) ? timezone : 'UTC';
  const todayStart = startOfZonedDay(now, tz);
  const dayCount = range === 'today' ? 1 : range === '7d' ? 7 : 30;
  const start = addZonedDays(todayStart, tz, -(dayCount - 1));
  const days: EnergyDayWindow[] = Array.from({ length: dayCount }, (_, i) => {
    const dayStart = addZonedDays(start, tz, i);
    const isToday = i === dayCount - 1;
    return {
      date: zonedDateKey(dayStart, tz),
      label: zonedWeekdayLabel(dayStart, tz),
      start: dayStart,
      end: isToday ? now : addZonedDays(dayStart, tz, 1),
      isToday,
    };
  });
  const durationMs = now.getTime() - start.getTime();
  return {
    range,
    start,
    end: now,
    previousStart: new Date(start.getTime() - durationMs),
    previousEnd: start,
    days,
  };
}

// ─── Window-clipped integration ──────────────────────────────────────────────

export interface WindowEnergy {
  kwh: number;
  /** Hours of [start, end] actually spanned by integrated segments. */
  coveredHours: number;
  /** Power samples with a timestamp inside [start, end]. */
  samples: number;
  avgWatts: number;
  peakWatts: number;
}

/**
 * Trapezoidal kWh inside [start, end], reusing the Reports segment rule
 * (powerSegments: gaps > 2h are not integrated across). Segments crossing
 * a window edge are clipped with linear interpolation, so a sample just
 * before local midnight still contributes its share of today — pass
 * samples from a little before `start` to get that. The result is a lower
 * bound whenever coverage is under 100%.
 */
export function integrateWindow(samples: PowerSample[], start: Date, end: Date): WindowEnergy {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const inWindow = samples.filter(
    (s) => s.timestamp.getTime() >= startMs && s.timestamp.getTime() <= endMs
  );
  let wattHours = 0;
  let coveredMs = 0;
  for (const segment of powerSegments(samples)) {
    const segStart = segment.start.getTime();
    const segEnd = segment.end.getTime();
    const clipStart = Math.max(segStart, startMs);
    const clipEnd = Math.min(segEnd, endMs);
    if (clipEnd <= clipStart) continue;
    const span = segEnd - segStart;
    const wattsAt = (t: number) =>
      segment.startWatts + ((segment.endWatts - segment.startWatts) * (t - segStart)) / span;
    wattHours += ((wattsAt(clipStart) + wattsAt(clipEnd)) / 2) * ((clipEnd - clipStart) / 3_600_000);
    coveredMs += clipEnd - clipStart;
  }
  return {
    kwh: Math.round((wattHours / 1000) * 1000) / 1000,
    coveredHours: Math.round((coveredMs / 3_600_000) * 100) / 100,
    samples: inWindow.length,
    avgWatts:
      inWindow.length === 0
        ? 0
        : Math.round((inWindow.reduce((t, s) => t + s.watts, 0) / inWindow.length) * 10) / 10,
    peakWatts:
      inWindow.length === 0 ? 0 : Math.round(Math.max(...inWindow.map((s) => s.watts)) * 10) / 10,
  };
}

/** Coverage of a window in %, capped at 100; null when the window is empty. */
export function coveragePercent(coveredHours: number, windowHours: number): number | null {
  if (windowHours <= 0) return null;
  return Math.min(100, Math.round((coveredHours / windowHours) * 1000) / 10);
}

/**
 * % change vs the previous window, or null when there is nothing honest to
 * compare against (no previous consumption recorded).
 */
export function changePercent(currentKwh: number, previousKwh: number): number | null {
  if (previousKwh <= 0) return null;
  return Math.round(((currentKwh - previousKwh) / previousKwh) * 1000) / 10;
}
