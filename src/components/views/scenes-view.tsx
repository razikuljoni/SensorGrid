'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Check,
  Clapperboard,
  Info,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sunrise,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { qk, useScenes } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import {
  SCENE_ICONS,
  parseTargetValue,
  targetValueText,
  validateSceneInput,
  type SceneIcon,
} from '@/lib/scenes';
import type {
  SceneApplyResponseDTO,
  SceneConfirmationDTO,
  SceneDTO,
  ScenesResponseDTO,
} from '@/lib/types';

// ─── Scenes ──────────────────────────────────────────────────────────────────
// Operations > Scenes. A scene is a named target state across devices: each
// action writes one twin desired key, applying dispatches one command per
// device with the pending delta, and the Confirmed column is derived live
// from twin reported state — Pending until the device actually reports the
// target, Offline-pending while it is unreachable. The card toggle arms the
// optional daily schedule (cron-fired, stated plainly below); Apply now
// works whether the scene is armed or not. Apply needs OPERATOR+, editing
// needs ENGINEER+ — the API enforces the same rules.

const SCENE_ICON: Record<SceneIcon, LucideIcon> = {
  sunrise: Sunrise,
  clapperboard: Clapperboard,
  moon: Moon,
  shield: Shield,
  sparkles: Sparkles,
};

interface DraftAction {
  deviceId: string;
  key: string;
  valueText: string;
}

interface Draft {
  /** null = creating a new scene. */
  sceneId: string | null;
  name: string;
  description: string;
  icon: SceneIcon;
  enabled: boolean;
  /** '' = manual, otherwise "HH:MM" daily. */
  scheduleTime: string;
  actions: DraftAction[];
}

function draftFromScene(scene: SceneDTO): Draft {
  return {
    sceneId: scene.id,
    name: scene.name,
    description: scene.description ?? '',
    icon: scene.icon,
    enabled: scene.enabled,
    scheduleTime: scene.scheduleTime ?? '',
    actions: scene.actions.map((a) => ({
      deviceId: a.deviceId,
      key: a.key,
      valueText: targetValueText(a.value),
    })),
  };
}

function newDraft(data: ScenesResponseDTO): Draft {
  const device = data.devices[0];
  const firstKey = device ? (Object.keys(device.desired)[0] ?? 'led') : 'led';
  return {
    sceneId: null,
    name: '',
    description: '',
    icon: 'sparkles',
    enabled: true,
    scheduleTime: '',
    actions: [{ deviceId: device?.id ?? '', key: firstKey, valueText: 'true' }],
  };
}

async function sceneRequest(path: string, init: RequestInit): Promise<unknown> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
  return j;
}

export function ScenesView() {
  const { data, isLoading, isError, error, refetch } = useScenes();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const invalidate = React.useCallback(() => qc.invalidateQueries({ queryKey: qk.scenes }), [qc]);

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <Skeleton className="h-16 w-72" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:p-6">
        <Card className="flex flex-col items-start gap-3 p-6">
          <p className="text-sm font-medium">Could not load scenes</p>
          <p className="text-sm text-text-muted">
            {error instanceof Error ? error.message : 'Request failed'}
          </p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const { canApply, canEdit, role } = data.actor;
  const selected =
    data.scenes.find((s) => s.id === selectedId) ??
    data.scenes.find((s) => s.name === 'Movie') ??
    data.scenes[0] ??
    null;
  const hasSchedule = data.scenes.some((s) => s.scheduleTime);

  const apply = async (scene: SceneDTO) => {
    setBusy(`apply-${scene.id}`);
    setSelectedId(scene.id);
    try {
      const result = (await sceneRequest(`/api/scenes/${scene.id}/apply`, {
        method: 'POST',
      })) as SceneApplyResponseDTO;
      const sent = result.results.filter((r) => r.outcome === 'command-sent').length;
      const offline = result.results.filter((r) => r.outcome === 'pending-offline').length;
      toast.success(`${scene.name} applied`, {
        description:
          `${sent} device command${sent === 1 ? '' : 's'} sent` +
          (offline ? ` · ${offline} offline (delta pending in desired state)` : '') +
          ` · ${result.confirmedCount}/${scene.actions.length} actions confirmed so far`,
      });
      await invalidate();
    } catch (e) {
      toast.error(`Could not apply ${scene.name}`, {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (scene: SceneDTO, enabled: boolean) => {
    setBusy(`toggle-${scene.id}`);
    try {
      await sceneRequest(`/api/scenes/${scene.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      toast.success(enabled ? `${scene.name} schedule armed` : `${scene.name} schedule disarmed`, {
        description: scene.scheduleTime
          ? `Daily ${scene.scheduleTime} (${data.timezone}). Apply now works either way.`
          : 'Manual scene — Apply now works either way.',
      });
      await invalidate();
    } catch (e) {
      toast.error(`Could not update ${scene.name}`, {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setBusy(null);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    const input = {
      name: draft.name,
      description: draft.description || null,
      icon: draft.icon,
      enabled: draft.enabled,
      scheduleTime: draft.scheduleTime || null,
      actions: draft.actions.map((a) => ({
        deviceId: a.deviceId,
        key: a.key,
        value: parseTargetValue(a.valueText),
      })),
    };
    const validated = validateSceneInput(input);
    if ('error' in validated) {
      toast.error('Scene is not valid', { description: validated.error });
      return;
    }
    setBusy('save');
    try {
      const result = (await sceneRequest(
        draft.sceneId ? `/api/scenes/${draft.sceneId}` : '/api/scenes',
        { method: draft.sceneId ? 'PATCH' : 'POST', body: JSON.stringify(validated) }
      )) as { scene: SceneDTO };
      toast.success(draft.sceneId ? `${result.scene.name} saved` : `${result.scene.name} created`);
      setSelectedId(result.scene.id);
      setDraft(null);
      await invalidate();
    } catch (e) {
      toast.error('Could not save scene', {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setBusy(null);
    }
  };

  const deleteScene = async (scene: SceneDTO) => {
    setBusy(`delete-${scene.id}`);
    try {
      await sceneRequest(`/api/scenes/${scene.id}`, { method: 'DELETE' });
      toast.success(`${scene.name} deleted`, {
        description: 'Device desired state already applied is left as-is.',
      });
      if (selectedId === scene.id) setSelectedId(null);
      setDraft(null);
      await invalidate();
    } catch (e) {
      toast.error(`Could not delete ${scene.name}`, {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          Operations <span className="mx-0.5">›</span> Scenes
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Scenes</h2>
        <p className="mt-1 text-sm text-text-muted">
          Named target states across devices — apply instantly or on a schedule.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-text-muted">
          {data.scenes.length} scene{data.scenes.length === 1 ? '' : 's'}
          {data.lastRun &&
            ` · last run ${data.lastRun.sceneName}, ${formatLastRun(data.lastRun.at, data.timezone)}`}
        </p>
        <Button
          size="sm"
          className="ml-auto"
          disabled={!canEdit || data.devices.length === 0}
          title={canEdit ? undefined : `Role ${role} cannot edit scenes (ENGINEER+)`}
          onClick={() => setDraft(newDraft(data))}
        >
          <Plus className="size-4" /> New scene
        </Button>
      </div>

      {data.scenes.length === 0 && !draft ? (
        <Card className="flex flex-col items-start gap-2 p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="size-4 text-accent" /> No scenes yet
          </p>
          <p className="text-sm text-text-muted">
            A scene bundles twin target values across devices — lights dim, interval slow, outlets
            off — and applies them in one tap, with per-action confirmation from reported state.
            {canEdit ? ' Create the first one.' : ' An engineer can create the first one.'}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.scenes.map((scene) => (
            <SceneCard
              key={scene.id}
              scene={scene}
              selected={selected?.id === scene.id && !draft}
              canApply={canApply}
              canEdit={canEdit}
              role={role}
              busy={busy}
              onSelect={() => {
                setSelectedId(scene.id);
                setDraft(null);
              }}
              onApply={() => apply(scene)}
              onToggle={(enabled) => toggle(scene, enabled)}
              onEdit={() => {
                setSelectedId(scene.id);
                setDraft(draftFromScene(scene));
              }}
            />
          ))}
        </div>
      )}

      {/* Builder / actions table */}
      {(draft || selected) && (
        <Card className="p-4 sm:p-5">
          {draft ? (
            <SceneBuilder
              data={data}
              draft={draft}
              setDraft={setDraft}
              busy={busy === 'save'}
              onSave={saveDraft}
              onCancel={() => setDraft(null)}
              onDelete={
                draft.sceneId
                  ? () => {
                      const scene = data.scenes.find((s) => s.id === draft.sceneId);
                      if (scene) void deleteScene(scene);
                    }
                  : null
              }
            />
          ) : (
            selected && <SceneActionsTable scene={selected} />
          )}
        </Card>
      )}

      {/* Schedule / RBAC honesty */}
      <p className="flex items-start gap-1.5 text-xs text-text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Each action writes desired twin state; devices confirm via reported state, and offline
          devices keep their delta pending until they reconnect. The card toggle arms the daily
          schedule — Apply now works either way.
          {hasSchedule &&
            (data.cronConfigured
              ? ` Schedules run daily in ${data.timezone} via the cron endpoint.`
              : ` Schedules are daily in ${data.timezone}, but CRON_SECRET is not set, so scheduled scenes will not fire on their own — point a scheduler at /api/scenes/cron to enable them.`)}
          {!canApply && ` Your role (${role}) is read-only here: applying needs OPERATOR+.`}
          {canApply &&
            !canEdit &&
            ` Your role (${role}) can apply scenes; editing needs ENGINEER+.`}
        </span>
      </p>
    </div>
  );
}

function formatLastRun(iso: string, timezone: string): string {
  const date = new Date(iso);
  const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(d);
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  if (dayKey(date) === today) return `today ${time}`;
  if (dayKey(date) === yesterday) return `yesterday ${time}`;
  return `${new Intl.DateTimeFormat('en-US', { timeZone: timezone, month: 'short', day: 'numeric' }).format(date)}, ${time}`;
}

function SceneCard({
  scene,
  selected,
  canApply,
  canEdit,
  role,
  busy,
  onSelect,
  onApply,
  onToggle,
  onEdit,
}: {
  scene: SceneDTO;
  selected: boolean;
  canApply: boolean;
  canEdit: boolean;
  role: string;
  busy: string | null;
  onSelect: () => void;
  onApply: () => void;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
}) {
  const Icon = SCENE_ICON[scene.icon];
  return (
    <Card
      className={cn('cursor-pointer p-4 transition-colors sm:p-5', selected && 'border-accent/60')}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <Icon className="size-4 text-accent" aria-hidden />
          {scene.name}
        </h3>
        <Switch
          checked={scene.enabled}
          disabled={!canEdit || busy === `toggle-${scene.id}`}
          onCheckedChange={onToggle}
          onClick={(e) => e.stopPropagation()}
          aria-label={
            scene.scheduleTime
              ? `Arm ${scene.name} daily ${scene.scheduleTime} schedule`
              : `${scene.name} enabled`
          }
          title={
            canEdit
              ? scene.scheduleTime
                ? `Arms the daily ${scene.scheduleTime} schedule`
                : 'Manual scene — toggle is kept for when a schedule is added'
              : `Role ${role} cannot edit scenes (ENGINEER+)`
          }
          className="data-[state=checked]:bg-success"
        />
      </div>
      <p className="mt-2 min-h-5 text-sm text-text-muted">{scene.description ?? '—'}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div className="text-sm text-text-muted">
          <p>
            {scene.deviceCount} device{scene.deviceCount === 1 ? '' : 's'} · {scene.scheduleLabel}
          </p>
          <p className="mt-0.5 text-xs">
            {scene.confirmedCount}/{scene.actions.length} actions confirmed
            {scene.pendingCount > 0 && ` · ${scene.pendingCount} pending`}
          </p>
        </div>
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            disabled={!canApply || busy === `apply-${scene.id}`}
            title={canApply ? undefined : `Role ${role} cannot apply scenes (OPERATOR+)`}
            onClick={onApply}
          >
            {busy === `apply-${scene.id}` ? 'Applying…' : 'Apply now'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!canEdit}
            title={canEdit ? undefined : `Role ${role} cannot edit scenes (ENGINEER+)`}
            onClick={onEdit}
          >
            Edit
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ConfirmationChip({ confirmation }: { confirmation: SceneConfirmationDTO }) {
  if (confirmation === 'reported') {
    return (
      <Badge variant="outline" className="border-success/40 bg-success/10 font-medium text-success">
        <Check className="size-3" /> Reported
      </Badge>
    );
  }
  if (confirmation === 'offline') {
    return (
      <Badge variant="outline" className="border-danger/40 bg-danger/10 font-medium text-danger">
        Offline — pending
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-warning/40 bg-warning/10 font-medium text-warning">
      Pending…
    </Badge>
  );
}

function SceneActionsTable({ scene }: { scene: SceneDTO }) {
  return (
    <>
      <h3 className="text-base font-semibold">Scene builder — {scene.name}</h3>
      <p className="mt-0.5 text-sm text-text-muted">
        Each action writes desired twin state; devices confirm via reported state.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
              <th className="py-2 pr-4 font-medium">Device</th>
              <th className="py-2 pr-4 font-medium">Action</th>
              <th className="py-2 pr-4 font-medium">Target</th>
              <th className="py-2 font-medium">Confirmed</th>
            </tr>
          </thead>
          <tbody>
            {scene.actions.map((action) => (
              <tr key={action.id} className="border-b border-border/60 last:border-0">
                <td className="py-3 pr-4 font-medium">{action.deviceName}</td>
                <td className="py-3 pr-4 font-mono text-[13px] text-accent">{action.key}</td>
                <td className="py-3 pr-4 tabular-nums">{action.targetLabel}</td>
                <td className="py-3">
                  <ConfirmationChip confirmation={action.confirmation} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function SceneBuilder({
  data,
  draft,
  setDraft,
  busy,
  onSave,
  onCancel,
  onDelete,
}: {
  data: ScenesResponseDTO;
  draft: Draft;
  setDraft: (draft: Draft) => void;
  busy: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete: (() => void) | null;
}) {
  const patch = (partial: Partial<Draft>) => setDraft({ ...draft, ...partial });
  const patchAction = (index: number, partial: Partial<DraftAction>) =>
    patch({ actions: draft.actions.map((a, i) => (i === index ? { ...a, ...partial } : a)) });

  return (
    <>
      <h3 className="text-base font-semibold">
        {draft.sceneId ? `Scene builder — ${draft.name || '…'}` : 'New scene'}
      </h3>
      <p className="mt-0.5 text-sm text-text-muted">
        Each action writes one desired twin key. Targets: <span className="font-mono">true</span>/
        <span className="font-mono">false</span> and numbers are typed; anything else is a string
        (e.g. <span className="font-mono">off</span>, <span className="font-mono">medium</span>).
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="scene-name" className="text-xs text-text-muted">
            Name
          </Label>
          <Input
            id="scene-name"
            value={draft.name}
            maxLength={60}
            placeholder="Movie"
            onChange={(e) => patch({ name: e.target.value })}
            className="h-9 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-1">
          <Label htmlFor="scene-description" className="text-xs text-text-muted">
            Description
          </Label>
          <Input
            id="scene-description"
            value={draft.description}
            maxLength={240}
            placeholder="Living LED dim · bedroom LED off"
            onChange={(e) => patch({ description: e.target.value })}
            className="h-9 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-text-muted">Icon</Label>
          <Select value={draft.icon} onValueChange={(v) => patch({ icon: v as SceneIcon })}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCENE_ICONS.map((icon) => (
                <SelectItem key={icon} value={icon}>
                  {icon}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="scene-schedule" className="text-xs text-text-muted">
            Schedule (daily, {data.timezone} — empty = manual)
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="scene-schedule"
              type="time"
              value={draft.scheduleTime}
              onChange={(e) => patch({ scheduleTime: e.target.value })}
              className="h-9 text-sm"
            />
            <Switch
              checked={draft.enabled}
              onCheckedChange={(enabled) => patch({ enabled })}
              aria-label="Arm schedule"
              className="data-[state=checked]:bg-success"
            />
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
              <th className="py-2 pr-3 font-medium">Device</th>
              <th className="py-2 pr-3 font-medium">Action (twin key)</th>
              <th className="py-2 pr-3 font-medium">Target</th>
              <th className="py-2 font-medium">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {draft.actions.map((action, index) => {
              const device = data.devices.find((d) => d.id === action.deviceId);
              const knownKeys = device
                ? [...new Set([...Object.keys(device.desired), ...Object.keys(device.reported)])]
                : [];
              return (
                <tr key={index} className="border-b border-border/60 last:border-0">
                  <td className="py-2 pr-3">
                    <Select
                      value={action.deviceId}
                      onValueChange={(v) => patchAction(index, { deviceId: v })}
                    >
                      <SelectTrigger className="h-8 min-w-44 text-sm" aria-label="Action device">
                        <SelectValue placeholder="Pick a device" />
                      </SelectTrigger>
                      <SelectContent>
                        {data.devices.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                            {d.status === 'OFFLINE' ? ' (offline)' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="py-2 pr-3">
                    <Input
                      value={action.key}
                      list={`scene-keys-${index}`}
                      placeholder="brightness"
                      aria-label="Twin key"
                      onChange={(e) => patchAction(index, { key: e.target.value })}
                      className="h-8 font-mono text-[13px]"
                    />
                    <datalist id={`scene-keys-${index}`}>
                      {knownKeys.map((key) => (
                        <option key={key} value={key} />
                      ))}
                    </datalist>
                  </td>
                  <td className="py-2 pr-3">
                    <Input
                      value={action.valueText}
                      placeholder="20"
                      aria-label="Target value"
                      onChange={(e) => patchAction(index, { valueText: e.target.value })}
                      className="h-8 font-mono text-[13px]"
                    />
                  </td>
                  <td className="py-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8 text-danger hover:bg-danger/10 hover:text-danger"
                      disabled={draft.actions.length <= 1}
                      title={
                        draft.actions.length <= 1
                          ? 'A scene needs at least one action'
                          : 'Remove action'
                      }
                      aria-label="Remove action"
                      onClick={() =>
                        patch({ actions: draft.actions.filter((_, i) => i !== index) })
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            patch({
              actions: [
                ...draft.actions,
                { deviceId: data.devices[0]?.id ?? '', key: '', valueText: '' },
              ],
            })
          }
        >
          <Plus className="size-4" /> Add action
        </Button>
        <div className="ml-auto flex items-center gap-2">
          {onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="destructive">
                  Delete scene
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {draft.name || 'this scene'}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    The scene and its actions are removed. Device desired state already applied is
                    left as-is — deleting a scene is not an undo. Automations pointing at it will
                    log “scene not found” and apply nothing.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button size="sm" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" disabled={busy} onClick={onSave}>
            {busy ? 'Saving…' : draft.sceneId ? 'Save scene' : 'Create scene'}
          </Button>
        </div>
      </div>
    </>
  );
}
