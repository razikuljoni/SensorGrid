import { describe, expect, it } from 'vitest';
import {
  aggregateReadings,
  bucketStart,
  canExportReports,
  canManageReports,
  clampRangeDays,
  csvField,
  exportFilename,
  nextRunAt,
  normalizeFormat,
  parseRecipients,
  scheduleLabel,
  summarizeEnergy,
  toCsv,
  usesAggregates,
} from '@/lib/reports';

describe('reports RBAC', () => {
  it('every member can export, scheduling needs ENGINEER', () => {
    expect(canExportReports('VIEWER')).toBe(true);
    expect(canManageReports('VIEWER')).toBe(false);
    expect(canManageReports('OPERATOR')).toBe(false);
    expect(canManageReports('ENGINEER')).toBe(true);
    expect(canManageReports('OWNER')).toBe(true);
  });
});

describe('csv encoding', () => {
  it('quotes fields with commas, quotes and newlines', () => {
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('line1\nline2')).toBe('"line1\nline2"');
    expect(csvField(null)).toBe('');
    expect(csvField(42)).toBe('42');
  });

  it('neutralises spreadsheet formula injection but keeps negative numbers', () => {
    expect(csvField('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvField('@cmd')).toBe("'@cmd");
    expect(csvField(-12.5)).toBe('-12.5');
  });

  it('builds CRLF csv with a trailing newline', () => {
    expect(toCsv(['a', 'b'], [[1, 'x,y']])).toBe('a,b\r\n1,"x,y"\r\n');
  });
});

describe('ranges & filenames', () => {
  it('clamps range days', () => {
    expect(clampRangeDays(0)).toBe(1);
    expect(clampRangeDays(9999)).toBe(366);
    expect(clampRangeDays('nope')).toBe(7);
    expect(clampRangeDays(30)).toBe(30);
  });

  it('long telemetry ranges use hourly aggregates', () => {
    expect(usesAggregates('telemetry', 1)).toBe(false);
    expect(usesAggregates('telemetry', 7)).toBe(true);
    expect(usesAggregates('alerts', 30)).toBe(false);
  });

  it('names files by kind and window', () => {
    expect(
      exportFilename(
        'telemetry',
        'csv',
        new Date('2026-12-25T00:00:00Z'),
        new Date('2027-01-01T00:00:00Z')
      )
    ).toBe('telemetry-2026-12-25_2027-01-01.csv');
  });

  it('energy is csv-only', () => {
    expect(normalizeFormat('energy', 'json')).toBe('csv');
    expect(normalizeFormat('telemetry', 'json')).toBe('json');
    expect(normalizeFormat('telemetry', 'xml')).toBe('csv');
  });
});

describe('recipients', () => {
  it('parses, dedupes and validates', () => {
    expect(parseRecipients('a@x.io, b@x.io\na@x.io').recipients).toEqual(['a@x.io', 'b@x.io']);
    expect(parseRecipients(['not-an-email']).error).toContain('Invalid recipient');
    expect(parseRecipients('').recipients).toEqual([]);
  });
});

describe('schedule maths (UTC)', () => {
  const from = new Date('2027-01-01T12:00:00Z'); // a Friday

  it('daily rolls to tomorrow once today has passed', () => {
    expect(
      nextRunAt(
        { schedule: 'daily', scheduleTime: '08:00', scheduleDay: null },
        from
      )?.toISOString()
    ).toBe('2027-01-02T08:00:00.000Z');
    expect(
      nextRunAt(
        { schedule: 'daily', scheduleTime: '21:00', scheduleDay: null },
        from
      )?.toISOString()
    ).toBe('2027-01-01T21:00:00.000Z');
  });

  it('weekly finds the next target weekday', () => {
    // Next Monday after Fri 2027-01-01 is 2027-01-04.
    expect(
      nextRunAt({ schedule: 'weekly', scheduleTime: '08:00', scheduleDay: 1 }, from)?.toISOString()
    ).toBe('2027-01-04T08:00:00.000Z');
  });

  it('monthly finds the next month-day and clamps to the 28th', () => {
    expect(
      nextRunAt({ schedule: 'monthly', scheduleTime: '00:05', scheduleDay: 1 }, from)?.toISOString()
    ).toBe('2027-02-01T00:05:00.000Z');
    expect(
      nextRunAt(
        { schedule: 'monthly', scheduleTime: '00:05', scheduleDay: 31 },
        from
      )?.toISOString()
    ).toBe('2027-01-28T00:05:00.000Z');
  });

  it('unscheduled reports have no next run', () => {
    expect(
      nextRunAt({ schedule: 'none', scheduleTime: '08:00', scheduleDay: null }, from)
    ).toBeNull();
  });

  it('labels match the design wording', () => {
    expect(scheduleLabel({ schedule: 'weekly', scheduleTime: '08:00', scheduleDay: 1 })).toBe(
      'Mondays 08:00 UTC'
    );
    expect(scheduleLabel({ schedule: 'monthly', scheduleTime: '00:05', scheduleDay: 1 })).toBe(
      '1st of month 00:05 UTC'
    );
    expect(scheduleLabel({ schedule: 'daily', scheduleTime: '21:00', scheduleDay: null })).toBe(
      'Daily 21:00 UTC'
    );
  });
});

describe('energy summary', () => {
  it('integrates watts trapezoidally into kWh', () => {
    const samples = [0, 1, 2].map((h) => ({
      timestamp: new Date(Date.UTC(2027, 0, 1, h)),
      watts: 100,
    }));
    const summary = summarizeEnergy(samples);
    expect(summary.kwh).toBe(0.2); // 100 W × 2 h
    expect(summary.avgWatts).toBe(100);
    expect(summary.coveredHours).toBe(2);
  });

  it('does not integrate across long offline gaps', () => {
    const summary = summarizeEnergy([
      { timestamp: new Date('2027-01-01T00:00:00Z'), watts: 100 },
      { timestamp: new Date('2027-01-02T00:00:00Z'), watts: 100 },
    ]);
    expect(summary.kwh).toBe(0);
    expect(summary.coveredHours).toBe(0);
    expect(summary.samples).toBe(2);
  });

  it('handles no samples', () => {
    expect(summarizeEnergy([]).kwh).toBe(0);
  });
});

describe('aggregate bucketing', () => {
  it('floors to UTC hour/day', () => {
    const ts = new Date('2027-01-01T13:45:30Z');
    expect(bucketStart(ts, 'hour').toISOString()).toBe('2027-01-01T13:00:00.000Z');
    expect(bucketStart(ts, 'day').toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('groups readings into hour and day buckets with avg/min/max/count', () => {
    const buckets = aggregateReadings([
      {
        deviceId: 'd1',
        sensorKey: 'temperature',
        value: 20,
        timestamp: new Date('2027-01-01T13:05:00Z'),
      },
      {
        deviceId: 'd1',
        sensorKey: 'temperature',
        value: 22,
        timestamp: new Date('2027-01-01T13:55:00Z'),
      },
      {
        deviceId: 'd1',
        sensorKey: 'temperature',
        value: 26,
        timestamp: new Date('2027-01-01T14:05:00Z'),
      },
    ]);
    const hour13 = buckets.find((b) => b.bucket === 'hour' && b.bucketStart.getUTCHours() === 13);
    expect(hour13).toMatchObject({ avg: 21, min: 20, max: 22, count: 2 });
    const day = buckets.find((b) => b.bucket === 'day');
    expect(day).toMatchObject({ min: 20, max: 26, count: 3 });
    expect(day?.avg).toBeCloseTo(22.667, 3);
  });
});
