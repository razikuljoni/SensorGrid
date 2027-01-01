import { describe, it, expect } from 'vitest';
import {
  computeTwinDelta,
  deltaPayload,
  diffDesired,
  twinValuesEqual,
  validateDesiredState,
} from './twin';

describe('computeTwinDelta', () => {
  it('reports changed and not-reported desired keys as pending', () => {
    const delta = computeTwinDelta(
      { reportIntervalSec: 10, led: 'off', alertThresholdC: 32 },
      { reportIntervalSec: 30, led: 'on', alertThresholdC: 32 }
    );
    expect(delta).toEqual([
      { key: 'led', desired: 'off', reported: 'on', kind: 'changed' },
      { key: 'reportIntervalSec', desired: 10, reported: 30, kind: 'changed' },
    ]);
  });

  it('ignores reported-only telemetry keys', () => {
    const delta = computeTwinDelta(
      { led: false },
      { led: false, temperature: 28.2, humidity: 69.1, firmware: '1.4.2' }
    );
    expect(delta).toEqual([]);
  });

  it('marks desired keys the device never reported', () => {
    expect(computeTwinDelta({ pump: true }, {})).toEqual([
      { key: 'pump', desired: true, reported: undefined, kind: 'not-reported' },
    ]);
  });

  it('compares nested values structurally, not by key order', () => {
    expect(computeTwinDelta({ schedule: { on: 6, off: 22 } }, { schedule: { off: 22, on: 6 } })).toEqual([]);
    expect(twinValuesEqual([1, { a: 2 }], [1, { a: 2 }])).toBe(true);
    expect(twinValuesEqual('10', 10)).toBe(false);
  });
});

describe('deltaPayload / diffDesired', () => {
  it('builds a command payload from pending entries only', () => {
    const delta = computeTwinDelta({ led: 'off', fan: true }, { led: 'on', fan: true });
    expect(deltaPayload(delta)).toEqual({ led: 'off' });
  });

  it('lists added, changed, and removed desired keys', () => {
    expect(diffDesired({ led: 'on', fan: true }, { led: 'off', pump: false })).toEqual([
      { key: 'fan', from: true, to: undefined },
      { key: 'led', from: 'on', to: 'off' },
      { key: 'pump', from: undefined, to: false },
    ]);
  });
});

describe('validateDesiredState', () => {
  it('accepts scalar and nested JSON state', () => {
    expect(validateDesiredState({ led: 'off', interval: 10, nested: { a: [1, true, null] } })).toBeNull();
  });

  it('rejects non-objects, prototype keys, and non-finite numbers', () => {
    expect(validateDesiredState([1, 2])).toMatch(/JSON object/);
    expect(validateDesiredState(JSON.parse('{"__proto__": {"x": 1}}'))).toMatch(/not allowed/);
    expect(validateDesiredState({ value: Number.POSITIVE_INFINITY })).toMatch(/finite/);
  });

  it('rejects oversized state', () => {
    const big: Record<string, string> = {};
    for (let i = 0; i < 65; i++) big[`key${i}`] = 'x';
    expect(validateDesiredState(big)).toMatch(/64 properties/);
  });
});
