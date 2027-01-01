// Device Twin delta logic — shared by the API routes and the Twin screen.
//
// Semantics (AWS/Azure shadow style):
// - `desired` is what the operator wants the device to be.
// - `reported` is what the device last said it is. It also carries live
//   sensor readings (temperature, humidity, …) written by the engine.
// - The pending delta is only the desired keys the device has not yet
//   reported back with the same value. Reported-only keys are telemetry,
//   never a difference the operator has to resolve.

export type TwinState = Record<string, unknown>;

export interface TwinDeltaEntry {
  key: string;
  desired: unknown;
  /** Current reported value, or undefined when the device never reported it. */
  reported: unknown;
  kind: 'changed' | 'not-reported';
}

export interface TwinChange {
  key: string;
  from: unknown;
  to: unknown;
}

function isPlainObject(value: unknown): value is TwinState {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Structural equality for JSON values (key order independent). */
export function twinValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => twinValuesEqual(item, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((key) => key in b && twinValuesEqual(a[key], b[key]));
  }
  return false;
}

/** Desired keys the device has not confirmed yet — the delta to send. */
export function computeTwinDelta(desired: TwinState, reported: TwinState): TwinDeltaEntry[] {
  const delta: TwinDeltaEntry[] = [];
  for (const key of Object.keys(desired).sort()) {
    if (!(key in reported)) {
      delta.push({ key, desired: desired[key], reported: undefined, kind: 'not-reported' });
    } else if (!twinValuesEqual(desired[key], reported[key])) {
      delta.push({ key, desired: desired[key], reported: reported[key], kind: 'changed' });
    }
  }
  return delta;
}

/** The command payload for a delta: just the pending desired values. */
export function deltaPayload(delta: TwinDeltaEntry[]): TwinState {
  const payload: TwinState = {};
  for (const entry of delta) payload[entry.key] = entry.desired;
  return payload;
}

/** Key-level changes between two desired states (for sync history). */
export function diffDesired(previous: TwinState, next: TwinState): TwinChange[] {
  const changes: TwinChange[] = [];
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  for (const key of [...keys].sort()) {
    if (!twinValuesEqual(previous[key], next[key])) {
      changes.push({ key, from: previous[key], to: next[key] });
    }
  }
  return changes;
}

const MAX_DESIRED_KEYS = 64;
const MAX_KEY_LENGTH = 64;
const MAX_SERIALIZED_BYTES = 16_384;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Validate an operator-supplied desired state. Returns an error message,
 * or null when the state is safe to store and send to a device.
 */
export function validateDesiredState(value: unknown): string | null {
  if (!isPlainObject(value)) return 'Desired state must be a JSON object.';
  const keys = Object.keys(value);
  if (keys.length > MAX_DESIRED_KEYS) {
    return `Desired state is limited to ${MAX_DESIRED_KEYS} properties.`;
  }
  for (const key of keys) {
    if (!key.trim() || key.length > MAX_KEY_LENGTH) {
      return `Property names must be 1–${MAX_KEY_LENGTH} characters.`;
    }
    if (FORBIDDEN_KEYS.has(key)) return `Property name "${key}" is not allowed.`;
    const problem = validateJsonValue(value[key], key, 0);
    if (problem) return problem;
  }
  if (JSON.stringify(value).length > MAX_SERIALIZED_BYTES) {
    return 'Desired state is too large (16 KB limit).';
  }
  return null;
}

function validateJsonValue(value: unknown, path: string, depth: number): string | null {
  if (depth > 4) return `"${path}" is nested too deeply.`;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? null : `"${path}" must be a finite number.`;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = validateJsonValue(item, path, depth + 1);
      if (problem) return problem;
    }
    return null;
  }
  if (isPlainObject(value)) {
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) return `Property name "${key}" is not allowed.`;
      const problem = validateJsonValue(nested, `${path}.${key}`, depth + 1);
      if (problem) return problem;
    }
    return null;
  }
  return `"${path}" must be a string, number, boolean, null, array, or object.`;
}
