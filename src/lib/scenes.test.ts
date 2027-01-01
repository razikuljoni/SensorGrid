import { describe, expect, it } from 'vitest';
import {
  canApplyScene,
  canEditScenes,
  canViewScenes,
  confirmationFor,
  formatTargetValue,
  groupActionsByDevice,
  isSceneDue,
  nextSceneRun,
  parseTargetValue,
  scheduleLabel,
  sceneDeviceCount,
  targetValueText,
  validateSceneInput,
} from './scenes';

describe('scene RBAC', () => {
  it('every member views, OPERATOR+ applies, ENGINEER+ edits', () => {
    for (const role of ['OWNER', 'ADMIN', 'ENGINEER', 'OPERATOR', 'VIEWER'] as const) {
      expect(canViewScenes(role)).toBe(true);
    }
    expect(canApplyScene('VIEWER')).toBe(false);
    expect(canApplyScene('OPERATOR')).toBe(true);
    expect(canApplyScene('ENGINEER')).toBe(true);
    expect(canApplyScene('OWNER')).toBe(true);
    expect(canEditScenes('OPERATOR')).toBe(false);
    expect(canEditScenes('VIEWER')).toBe(false);
    expect(canEditScenes('ENGINEER')).toBe(true);
    expect(canEditScenes('ADMIN')).toBe(true);
    expect(canEditScenes('OWNER')).toBe(true);
  });
});

describe('validateSceneInput', () => {
  const valid = {
    name: 'Movie',
    description: 'Living LED dim',
    icon: 'clapperboard',
    enabled: true,
    scheduleTime: null,
    actions: [
      { deviceId: 'dev-living-esp32', key: 'brightness', value: 20 },
      { deviceId: 'dev-bedroom-esp', key: 'led', value: 'off' },
    ],
  };

  it('accepts a well-formed scene and trims strings', () => {
    const result = validateSceneInput({ ...valid, name: '  Movie  ' });
    expect(result).not.toHaveProperty('error');
    if (!('error' in result)) {
      expect(result.name).toBe('Movie');
      expect(result.actions).toHaveLength(2);
    }
  });

  it('defaults icon/enabled/schedule and treats empty schedule as manual', () => {
    const result = validateSceneInput({
      name: 'X',
      scheduleTime: '',
      actions: [{ deviceId: 'd1', key: 'led', value: true }],
    });
    expect(result).toMatchObject({ icon: 'sparkles', enabled: true, scheduleTime: null });
  });

  it('rejects bad names, schedules, icons and empty actions', () => {
    expect(validateSceneInput({ ...valid, name: '' })).toHaveProperty('error');
    expect(validateSceneInput({ ...valid, name: 'x'.repeat(61) })).toHaveProperty('error');
    expect(validateSceneInput({ ...valid, scheduleTime: '7:00' })).toHaveProperty('error');
    expect(validateSceneInput({ ...valid, scheduleTime: '24:00' })).toHaveProperty('error');
    expect(validateSceneInput({ ...valid, icon: 'rocket' })).toHaveProperty('error');
    expect(validateSceneInput({ ...valid, actions: [] })).toHaveProperty('error');
    expect(validateSceneInput(null)).toHaveProperty('error');
  });

  it('rejects duplicate device+key, forbidden keys and non-scalar values', () => {
    expect(
      validateSceneInput({
        ...valid,
        actions: [
          { deviceId: 'd1', key: 'led', value: true },
          { deviceId: 'd1', key: 'led', value: false },
        ],
      })
    ).toHaveProperty('error');
    expect(
      validateSceneInput({ ...valid, actions: [{ deviceId: 'd1', key: '__proto__', value: 1 }] })
    ).toHaveProperty('error');
    expect(
      validateSceneInput({ ...valid, actions: [{ deviceId: 'd1', key: 'led', value: { a: 1 } }] })
    ).toHaveProperty('error');
    expect(
      validateSceneInput({ ...valid, actions: [{ deviceId: '', key: 'led', value: true }] })
    ).toHaveProperty('error');
  });

  it('allows the same key on different devices', () => {
    const result = validateSceneInput({
      ...valid,
      actions: [
        { deviceId: 'd1', key: 'led', value: false },
        { deviceId: 'd2', key: 'led', value: 'off' },
      ],
    });
    expect(result).not.toHaveProperty('error');
  });
});

describe('target values', () => {
  it('parses builder text into typed values, keeping "off" a string', () => {
    expect(parseTargetValue('true')).toBe(true);
    expect(parseTargetValue('false')).toBe(false);
    expect(parseTargetValue('20')).toBe(20);
    expect(parseTargetValue('-3.5')).toBe(-3.5);
    expect(parseTargetValue('off')).toBe('off');
    expect(parseTargetValue(' medium ')).toBe('medium');
    expect(parseTargetValue('null')).toBeNull();
  });

  it('round-trips through targetValueText', () => {
    for (const value of [true, false, 20, 'off', 'medium', null] as const) {
      expect(parseTargetValue(targetValueText(value))).toEqual(value);
    }
  });

  it('formats the target column like the design', () => {
    expect(formatTargetValue('brightness', 20)).toBe('20%');
    expect(formatTargetValue('led', false)).toBe('off');
    expect(formatTargetValue('outlet3', true)).toBe('on');
    expect(formatTargetValue('led', 'off')).toBe('off');
    expect(formatTargetValue('reportIntervalSec', 60)).toBe('60s');
    expect(formatTargetValue('sensitivity', 'high')).toBe('high');
  });
});

describe('confirmationFor', () => {
  it('reported only when the twin reported exactly the target', () => {
    expect(confirmationFor(20, { brightness: 20 }, 'brightness', 'ONLINE')).toBe('reported');
    expect(confirmationFor('off', { led: 'off' }, 'led', 'OFFLINE')).toBe('reported');
    expect(confirmationFor(false, { led: 'off' }, 'led', 'ONLINE')).toBe('pending');
  });

  it('pending when reachable, offline when unreachable and unconfirmed', () => {
    expect(confirmationFor(20, { brightness: 60 }, 'brightness', 'ONLINE')).toBe('pending');
    expect(confirmationFor(20, {}, 'brightness', 'WARNING')).toBe('pending');
    expect(confirmationFor('closed', { door: 'open' }, 'door', 'OFFLINE')).toBe('offline');
  });
});

describe('grouping', () => {
  it('groups actions into per-device desired patches', () => {
    const grouped = groupActionsByDevice([
      { deviceId: 'd1', key: 'led', value: true },
      { deviceId: 'd1', key: 'brightness', value: 80 },
      { deviceId: 'd2', key: 'led', value: 'off' },
    ]);
    expect(grouped.get('d1')).toEqual({ led: true, brightness: 80 });
    expect(grouped.get('d2')).toEqual({ led: 'off' });
    expect(sceneDeviceCount([{ deviceId: 'd1' }, { deviceId: 'd1' }, { deviceId: 'd2' }])).toBe(2);
  });
});

describe('schedule maths (Asia/Dhaka, UTC+6)', () => {
  // 2027-01-01 23:51 +06 = 17:51 UTC.
  const lateEvening = new Date('2027-01-01T17:51:00Z');

  it('next run is today before the time, tomorrow after it', () => {
    // 07:00 +06 tomorrow = 01:00 UTC tomorrow.
    expect(nextSceneRun('07:00', 'Asia/Dhaka', lateEvening)?.toISOString()).toBe(
      '2027-01-02T01:00:00.000Z'
    );
    // 23:55 +06 today = 17:55 UTC today.
    expect(nextSceneRun('23:55', 'Asia/Dhaka', lateEvening)?.toISOString()).toBe(
      '2027-01-01T17:55:00.000Z'
    );
    expect(nextSceneRun(null, 'Asia/Dhaka', lateEvening)).toBeNull();
  });

  it('due only when armed, past today\u2019s instant, and not already run', () => {
    const base = { enabled: true, scheduleTime: '07:00', lastScheduledAt: null };
    expect(isSceneDue(base, 'Asia/Dhaka', lateEvening)).toBe(true);
    expect(isSceneDue({ ...base, enabled: false }, 'Asia/Dhaka', lateEvening)).toBe(false);
    expect(isSceneDue({ ...base, scheduleTime: null }, 'Asia/Dhaka', lateEvening)).toBe(false);
    // Ran at today's 07:00 +06 (01:00 UTC) → not due again today.
    expect(
      isSceneDue(
        { ...base, lastScheduledAt: new Date('2027-01-01T01:00:00Z') },
        'Asia/Dhaka',
        lateEvening
      )
    ).toBe(false);
    // Ran yesterday → due again today (same-day catch-up).
    expect(
      isSceneDue(
        { ...base, lastScheduledAt: new Date('2026-12-31T01:00:00Z') },
        'Asia/Dhaka',
        lateEvening
      )
    ).toBe(true);
    // Before today's instant → not due.
    expect(isSceneDue(base, 'Asia/Dhaka', new Date('2027-01-01T00:30:00Z'))).toBe(false);
  });

  it('labels schedules like the design cards', () => {
    expect(scheduleLabel('07:00')).toBe('daily 07:00');
    expect(scheduleLabel(null)).toBe('manual');
  });
});
