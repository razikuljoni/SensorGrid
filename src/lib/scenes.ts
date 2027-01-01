import type { OrgRole } from '@/lib/types';
import { roleAtLeast } from '@/lib/roles';
import {
  addZonedDays,
  isValidTimezone,
  startOfZonedDay,
  zonedDateKey,
  zonedTimeToUtc,
} from '@/lib/energy';
import { twinValuesEqual } from '@/lib/twin';

// ─── Scenes: pure helpers ────────────────────────────────────────────────────
// Client-safe (no db, no node imports): the Scenes screen and the API share
// validation, RBAC, target formatting, confirmation derivation and schedule
// maths, so the UI can never offer an action the server would reject.
//
// A scene action writes one twin desired key on one device. Confirmation is
// derived live from the twin's reported state — never stored — so a
// "Reported" chip always means the device actually reported that value.

export const SCENE_ICONS = ['sunrise', 'clapperboard', 'moon', 'shield', 'sparkles'] as const;
export type SceneIcon = (typeof SCENE_ICONS)[number];

export function isSceneIcon(value: unknown): value is SceneIcon {
  return typeof value === 'string' && (SCENE_ICONS as readonly string[]).includes(value);
}

// ─── RBAC ────────────────────────────────────────────────────────────────────
// Viewing is open to every member. Applying a scene is an operator action
// (the Members role matrix: "Acknowledge alerts, run scenes" = OPERATOR) —
// deliberately below the ENGINEER bar for raw commands/twin edits, because
// a scene is a pre-approved bundle an engineer already defined. Creating,
// editing, toggling (arming the schedule) and deleting scenes changes that
// bundle, so it requires ENGINEER.

export const SCENE_APPLY_MIN_ROLE: OrgRole = 'OPERATOR';
export const SCENE_EDIT_MIN_ROLE: OrgRole = 'ENGINEER';

export function canViewScenes(role: OrgRole): boolean {
  return roleAtLeast(role, 'VIEWER');
}

export function canApplyScene(role: OrgRole): boolean {
  return roleAtLeast(role, SCENE_APPLY_MIN_ROLE);
}

export function canEditScenes(role: OrgRole): boolean {
  return roleAtLeast(role, SCENE_EDIT_MIN_ROLE);
}

// ─── Action targets ──────────────────────────────────────────────────────────

/** Scalar twin target values a scene action may write. */
export type SceneTargetValue = string | number | boolean | null;

export interface SceneActionInput {
  deviceId: string;
  key: string;
  value: SceneTargetValue;
}

export interface SceneInput {
  name: string;
  description: string | null;
  icon: SceneIcon;
  enabled: boolean;
  /** "HH:MM" daily in the org timezone, or null = manual only. */
  scheduleTime: string | null;
  actions: SceneActionInput[];
}

export const MAX_SCENE_ACTIONS = 64;
const KEY_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isScheduleTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_RE.test(value);
}

function isTargetValue(value: unknown): value is SceneTargetValue {
  return (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

/**
 * Validate a create/edit scene body. Device existence/org membership is the
 * server's job (it needs the database); everything shape-level lives here.
 */
export function validateSceneInput(body: unknown): SceneInput | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Expected a scene object' };
  const raw = body as Record<string, unknown>;

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || name.length > 60) return { error: 'Scene name must be 1–60 characters' };

  const description =
    typeof raw.description === 'string' && raw.description.trim() ? raw.description.trim() : null;
  if (description && description.length > 240) {
    return { error: 'Description must be at most 240 characters' };
  }

  const icon = raw.icon === undefined ? 'sparkles' : raw.icon;
  if (!isSceneIcon(icon)) return { error: `icon must be one of ${SCENE_ICONS.join(', ')}` };

  const enabled = raw.enabled === undefined ? true : raw.enabled;
  if (typeof enabled !== 'boolean') return { error: 'enabled must be a boolean' };

  const scheduleTime =
    raw.scheduleTime === undefined || raw.scheduleTime === null || raw.scheduleTime === ''
      ? null
      : raw.scheduleTime;
  if (scheduleTime !== null && !isScheduleTime(scheduleTime)) {
    return { error: 'scheduleTime must be "HH:MM" (24h) or null for manual' };
  }

  if (!Array.isArray(raw.actions) || raw.actions.length === 0) {
    return { error: 'A scene needs at least one action' };
  }
  if (raw.actions.length > MAX_SCENE_ACTIONS) {
    return { error: `A scene is limited to ${MAX_SCENE_ACTIONS} actions` };
  }
  const actions: SceneActionInput[] = [];
  const seen = new Set<string>();
  for (const item of raw.actions) {
    if (!item || typeof item !== 'object') return { error: 'Each action must be an object' };
    const action = item as Record<string, unknown>;
    const deviceId = typeof action.deviceId === 'string' ? action.deviceId.trim() : '';
    if (!deviceId) return { error: 'Each action needs a device' };
    const key = typeof action.key === 'string' ? action.key.trim() : '';
    if (!KEY_RE.test(key) || FORBIDDEN_KEYS.has(key)) {
      return { error: `Invalid twin key: ${key || '(empty)'}` };
    }
    if (!isTargetValue(action.value)) {
      return { error: `Target for "${key}" must be a string, number, boolean or null` };
    }
    if (typeof action.value === 'string' && action.value.length > 120) {
      return { error: `Target for "${key}" is too long (120 characters max)` };
    }
    const dedupe = `${deviceId} ${key}`;
    if (seen.has(dedupe)) {
      return { error: `Duplicate action for key "${key}" on the same device` };
    }
    seen.add(dedupe);
    actions.push({ deviceId, key, value: action.value });
  }

  return { name, description, icon, enabled, scheduleTime, actions };
}

/**
 * Builder text input → typed target. "true"/"false" become booleans and
 * plain numbers become numbers; anything else stays a string (so the
 * bedroom hub's led: "off" round-trips as a string, not a boolean).
 */
export function parseTargetValue(text: string): SceneTargetValue {
  const trimmed = text.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

/** Typed target → builder text input (inverse of parseTargetValue). */
export function targetValueText(value: SceneTargetValue): string {
  if (value === null) return 'null';
  return String(value);
}

/** Target column label: 20% · on · off · 60s · medium. */
export function formatTargetValue(key: string, value: SceneTargetValue): string {
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  if (typeof value === 'number' && key === 'brightness') return `${value}%`;
  if (typeof value === 'number' && key === 'reportIntervalSec') return `${value}s`;
  return String(value);
}

// ─── Confirmation ────────────────────────────────────────────────────────────

export type SceneConfirmation = 'reported' | 'pending' | 'offline';

/**
 * Live confirmation for one action, from the device twin's reported state:
 * reported = device reported exactly the target; offline = target not
 * reported and the device is unreachable (delta waits in desired state);
 * pending = reachable but not confirmed yet.
 */
export function confirmationFor(
  value: SceneTargetValue,
  reported: Record<string, unknown>,
  key: string,
  deviceStatus: string
): SceneConfirmation {
  if (key in reported && twinValuesEqual(reported[key], value)) return 'reported';
  return deviceStatus === 'OFFLINE' ? 'offline' : 'pending';
}

/** Actions grouped per device: the desired-state patch each device gets. */
export function groupActionsByDevice(
  actions: SceneActionInput[]
): Map<string, Record<string, SceneTargetValue>> {
  const grouped = new Map<string, Record<string, SceneTargetValue>>();
  for (const action of actions) {
    const patch = grouped.get(action.deviceId) ?? {};
    patch[action.key] = action.value;
    grouped.set(action.deviceId, patch);
  }
  return grouped;
}

export function sceneDeviceCount(actions: Array<{ deviceId: string }>): number {
  return new Set(actions.map((a) => a.deviceId)).size;
}

// ─── Schedule ────────────────────────────────────────────────────────────────
// Daily at scheduleTime in the organization timezone (the same zone Energy
// uses for day boundaries). Scheduled runs are fired by the cron endpoint
// (/api/scenes/cron, CRON_SECRET) — there is no always-on worker, and the
// screen states that plainly instead of implying a live scheduler.

function candidateOn(dayStart: Date, scheduleTime: string, timezone: string): Date {
  const [year, month, day] = zonedDateKey(dayStart, timezone).split('-').map(Number);
  const [hour, minute] = scheduleTime.split(':').map(Number);
  return zonedTimeToUtc(year, month, day, timezone, hour, minute);
}

/** Today's scheduled instant (org timezone), whether past or future. */
export function scheduledInstantToday(scheduleTime: string, timezone: string, now: Date): Date {
  const tz = isValidTimezone(timezone) ? timezone : 'UTC';
  return candidateOn(startOfZonedDay(now, tz), scheduleTime, tz);
}

/** Next scheduled run strictly after `from`, or null for manual scenes. */
export function nextSceneRun(
  scheduleTime: string | null,
  timezone: string,
  from = new Date()
): Date | null {
  if (!scheduleTime) return null;
  const tz = isValidTimezone(timezone) ? timezone : 'UTC';
  const today = scheduledInstantToday(scheduleTime, tz, from);
  if (today.getTime() > from.getTime()) return today;
  return candidateOn(addZonedDays(startOfZonedDay(from, tz), tz, 1), scheduleTime, tz);
}

/**
 * Due for a scheduled run right now: armed, scheduled, today's instant has
 * passed, and no scheduled run has been stamped at/after that instant.
 * Catch-up is same-day only — a scene whose time passed yesterday while
 * cron was down does not fire a day late; it waits for today's instant.
 */
export function isSceneDue(
  scene: { enabled: boolean; scheduleTime: string | null; lastScheduledAt: Date | null },
  timezone: string,
  now = new Date()
): boolean {
  if (!scene.enabled || !scene.scheduleTime) return false;
  const instant = scheduledInstantToday(scene.scheduleTime, timezone, now);
  if (instant.getTime() > now.getTime()) return false;
  return !scene.lastScheduledAt || scene.lastScheduledAt.getTime() < instant.getTime();
}

export function scheduleLabel(scheduleTime: string | null): string {
  return scheduleTime ? `daily ${scheduleTime}` : 'manual';
}
