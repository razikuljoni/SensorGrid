import { describe, expect, it } from 'vitest';
import {
  canEditTariff,
  canViewEnergy,
  changePercent,
  coveragePercent,
  energyWindow,
  formatKwh,
  formatMoney,
  formatTariff,
  integrateWindow,
  isEnergyRange,
  startOfZonedDay,
  validateTariffInput,
  zonedDateKey,
} from './energy';

describe('energy RBAC', () => {
  it('lets every member view, ENGINEER+ (incl. ADMIN/OWNER) edit the tariff', () => {
    for (const role of ['OWNER', 'ADMIN', 'ENGINEER', 'OPERATOR', 'VIEWER'] as const) {
      expect(canViewEnergy(role)).toBe(true);
    }
    expect(canEditTariff('OWNER')).toBe(true);
    expect(canEditTariff('ADMIN')).toBe(true);
    expect(canEditTariff('ENGINEER')).toBe(true);
    expect(canEditTariff('OPERATOR')).toBe(false);
    expect(canEditTariff('VIEWER')).toBe(false);
  });
});

describe('validateTariffInput', () => {
  it('accepts and rounds a tariff + currency', () => {
    expect(validateTariffInput({ tariffPerKwh: 12.5, currency: 'BDT' })).toEqual({
      tariffPerKwh: 12.5,
      currency: 'BDT',
    });
    expect(validateTariffInput({ tariffPerKwh: '0.123456', currency: 'usd' })).toEqual({
      tariffPerKwh: 0.1235,
      currency: 'USD',
    });
    expect(validateTariffInput({ tariffPerKwh: 0, currency: 'EUR' })).toEqual({
      tariffPerKwh: 0,
      currency: 'EUR',
    });
  });

  it('rejects negative, huge, non-number tariffs and unknown currencies', () => {
    expect(validateTariffInput({ tariffPerKwh: -1, currency: 'BDT' })).toHaveProperty('error');
    expect(validateTariffInput({ tariffPerKwh: 10001, currency: 'BDT' })).toHaveProperty('error');
    expect(validateTariffInput({ tariffPerKwh: 'abc', currency: 'BDT' })).toHaveProperty('error');
    expect(validateTariffInput({ tariffPerKwh: 12.5, currency: 'JPY' })).toHaveProperty('error');
    expect(validateTariffInput(null)).toHaveProperty('error');
    expect(validateTariffInput({})).toHaveProperty('error');
  });
});

describe('timezone day boundaries (Asia/Dhaka, UTC+6)', () => {
  it('local midnight is 18:00 UTC the previous day', () => {
    // 2027-01-01 23:40 +06 = 17:40 UTC
    const now = new Date('2027-01-01T17:40:00Z');
    expect(zonedDateKey(now, 'Asia/Dhaka')).toBe('2027-01-01');
    expect(startOfZonedDay(now, 'Asia/Dhaka').toISOString()).toBe('2026-12-31T18:00:00.000Z');
  });

  it('a UTC evening instant is already tomorrow in Dhaka', () => {
    const now = new Date('2027-01-01T19:30:00Z'); // 2027-01-02 01:30 +06
    expect(zonedDateKey(now, 'Asia/Dhaka')).toBe('2027-01-02');
    expect(startOfZonedDay(now, 'Asia/Dhaka').toISOString()).toBe('2027-01-01T18:00:00.000Z');
  });
});

describe('energyWindow', () => {
  const now = new Date('2027-01-01T17:40:00Z'); // Fri 2027-01-01 23:40 +06

  it('today is local midnight to now, previous is the equal duration before', () => {
    const w = energyWindow('today', now, 'Asia/Dhaka');
    expect(w.start.toISOString()).toBe('2026-12-31T18:00:00.000Z');
    expect(w.end).toEqual(now);
    expect(w.days).toHaveLength(1);
    expect(w.days[0]).toMatchObject({ date: '2027-01-01', label: 'Fri', isToday: true });
    expect(w.previousEnd).toEqual(w.start);
    expect(w.start.getTime() - w.previousStart.getTime()).toBe(
      w.end.getTime() - w.start.getTime()
    );
  });

  it('7d covers the last 7 local days including today', () => {
    const w = energyWindow('7d', now, 'Asia/Dhaka');
    expect(w.days).toHaveLength(7);
    expect(w.days[0].date).toBe('2026-12-26');
    expect(w.days[6].date).toBe('2027-01-01');
    expect(w.start.toISOString()).toBe('2026-12-25T18:00:00.000Z');
    // Daily bars tile the window with no gaps.
    for (let i = 1; i < w.days.length; i++) {
      expect(w.days[i].start).toEqual(w.days[i - 1].end);
    }
    expect(w.days[6].end).toEqual(now);
  });

  it('30d covers 30 local days; unknown ranges are rejected by the guard', () => {
    const w = energyWindow('30d', now, 'Asia/Dhaka');
    expect(w.days).toHaveLength(30);
    expect(w.days[0].date).toBe('2026-12-03');
    expect(isEnergyRange('7d')).toBe(true);
    expect(isEnergyRange('90d')).toBe(false);
    expect(isEnergyRange(null)).toBe(false);
  });

  it('falls back to UTC for an invalid timezone instead of throwing', () => {
    const w = energyWindow('today', now, 'Not/AZone');
    expect(w.start.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('integrateWindow', () => {
  const at = (iso: string, watts: number) => ({ timestamp: new Date(iso), watts });

  it('integrates constant power over the window', () => {
    const samples = [
      at('2027-01-01T00:00:00Z', 100),
      at('2027-01-01T01:00:00Z', 100),
      at('2027-01-01T02:00:00Z', 100),
    ];
    const result = integrateWindow(
      samples,
      new Date('2027-01-01T00:00:00Z'),
      new Date('2027-01-01T02:00:00Z')
    );
    expect(result.kwh).toBe(0.2);
    expect(result.coveredHours).toBe(2);
    expect(result.samples).toBe(3);
    expect(result.avgWatts).toBe(100);
    expect(result.peakWatts).toBe(100);
  });

  it('clips segments at window edges with interpolation', () => {
    // Ramp 0W → 200W over 2h; the second hour averages 150W = 0.15 kWh.
    const samples = [at('2027-01-01T00:00:00Z', 0), at('2027-01-01T02:00:00Z', 200)];
    const result = integrateWindow(
      samples,
      new Date('2027-01-01T01:00:00Z'),
      new Date('2027-01-01T02:00:00Z')
    );
    expect(result.kwh).toBe(0.15);
    expect(result.coveredHours).toBe(1);
    expect(result.samples).toBe(1);
  });

  it('does not integrate across gaps over 2 hours (lower bound)', () => {
    const samples = [
      at('2027-01-01T00:00:00Z', 100),
      at('2027-01-01T01:00:00Z', 100),
      at('2027-01-01T10:00:00Z', 100),
      at('2027-01-01T11:00:00Z', 100),
    ];
    const result = integrateWindow(
      samples,
      new Date('2027-01-01T00:00:00Z'),
      new Date('2027-01-01T11:00:00Z')
    );
    expect(result.kwh).toBe(0.2);
    expect(result.coveredHours).toBe(2);
  });

  it('handles no samples', () => {
    const result = integrateWindow([], new Date(), new Date());
    expect(result).toMatchObject({ kwh: 0, coveredHours: 0, samples: 0, avgWatts: 0 });
  });
});

describe('coverage and change', () => {
  it('caps coverage at 100 and returns null for an empty window', () => {
    expect(coveragePercent(12, 24)).toBe(50);
    expect(coveragePercent(30, 24)).toBe(100);
    expect(coveragePercent(0, 0)).toBeNull();
  });

  it('changePercent is null without a previous baseline', () => {
    expect(changePercent(18.4, 19.6)).toBe(-6.1);
    expect(changePercent(10, 0)).toBeNull();
    expect(changePercent(0, 0)).toBeNull();
  });
});

describe('formatting', () => {
  it('formats kWh, money and tariff like the design', () => {
    expect(formatKwh(18.4)).toBe('18.4');
    expect(formatKwh(9.1)).toBe('9.10'.replace(/0$/, ''));
    expect(formatKwh(0.42)).toBe('0.42');
    expect(formatKwh(0)).toBe('0');
    expect(formatMoney(230, 'BDT')).toBe('৳230');
    expect(formatMoney(18.5, 'BDT')).toBe('৳18.50');
    expect(formatMoney(1234.5, 'USD')).toBe('$1,235');
    expect(formatTariff(12.5, 'BDT')).toBe('৳12.50/kWh');
    expect(formatTariff(0.15, 'USD')).toBe('$0.15/kWh');
  });
});
