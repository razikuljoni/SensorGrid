'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Battery,
  Check,
  ChevronDown,
  ChevronRight,
  ImageIcon,
  Loader2,
  MapPin,
  Pencil,
  Signal,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { qk, useFloorplan } from '@/lib/hooks';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { DEVICE_STATUS_META, timeAgo } from '@/lib/status';
import { roleAtLeast } from '@/lib/roles';
import {
  clampPercent,
  countPins,
  fallbackPinPosition,
  formatReading,
  pinChipLabel,
  primaryReading,
  type FloorplanPoint,
} from '@/lib/floorplan';
import type {
  FloorplanDeviceDTO,
  FloorplanRoomDTO,
  FloorplanScopeDTO,
  LocationTreeNodeDTO,
} from '@/lib/types';

// ─── Map & Floorplan ─────────────────────────────────────────────────────────
// Overview > Floorplan. Rooms are the FLOOR location's ROOM/ZONE children
// (stored rectangles from Location.metadata, deterministic grid fallback),
// pins are devices at their persisted floorplanX/Y (room-centre fallback
// when unplaced), coloured by live status with the latest reading on the
// chip. Edit mode (ENGINEER+) drags pins and saves on drop; the optional
// background image is a URL stored in metadata — no blob storage is
// configured, so the screen says that instead of faking an upload.

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
  return j as T;
}

/** Drawer reading order: temperature/humidity first, like the design. */
const DRAWER_READING_ORDER = [
  'temperature',
  'humidity',
  'co2',
  'soil',
  'power',
  'light',
  'pressure',
  'voltage',
  'current',
];

function drawerReadings(device: FloorplanDeviceDTO) {
  return [...device.readings]
    .sort(
      (a, b) =>
        DRAWER_READING_ORDER.indexOf(a.sensorKey) - DRAWER_READING_ORDER.indexOf(b.sensorKey)
    )
    .slice(0, 4);
}

/** Most urgent device in a scope — the drawer's default selection. */
function defaultDevice(devices: FloorplanDeviceDTO[]): FloorplanDeviceDTO | null {
  return (
    devices.find((d) => d.status === 'CRITICAL') ??
    devices.find((d) => d.status === 'WARNING') ??
    devices[0] ??
    null
  );
}

export function FloorplanView() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useFloorplan();
  const openDevice = useAppStore((s) => s.openDevice);
  const refresh = React.useCallback(() => qc.invalidateQueries({ queryKey: qk.floorplan }), [qc]);

  const [pickedScopeId, setPickedScopeId] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<{ scopeId: string; deviceId: string } | null>(null);
  const [editMode, setEditMode] = React.useState(false);
  const [overrides, setOverrides] = React.useState<Record<string, FloorplanPoint>>({});
  const [dragging, setDragging] = React.useState<{
    deviceId: string;
    point: FloorplanPoint;
    moved: boolean;
  } | null>(null);
  const [savingPin, setSavingPin] = React.useState<string | null>(null);
  const [imageDraft, setImageDraft] = React.useState<string | null>(null);
  const [savingImage, setSavingImage] = React.useState(false);
  const [imageBroken, setImageBroken] = React.useState<string | null>(null);
  const [acking, setAcking] = React.useState(false);
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const nudgeTimers = React.useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const scope: FloorplanScopeDTO | null = React.useMemo(() => {
    if (!data || data.scopes.length === 0) return null;
    return data.scopes.find((s) => s.id === pickedScopeId) ?? data.scopes[0];
  }, [data, pickedScopeId]);

  const roomById = React.useMemo(
    () => new Map((scope?.rooms ?? []).map((r) => [r.id, r])),
    [scope]
  );

  const scopeDevices = React.useMemo(
    () => (data?.devices ?? []).filter((d) => d.locationId && roomById.has(d.locationId)),
    [data, roomById]
  );

  const selected: FloorplanDeviceDTO | null = React.useMemo(() => {
    if (!scope) return null;
    if (picked && picked.scopeId === scope.id) {
      const hit = scopeDevices.find((d) => d.id === picked.deviceId);
      if (hit) return hit;
    }
    return defaultDevice(scopeDevices);
  }, [scope, picked, scopeDevices]);

  const fleetCounts = React.useMemo(
    () => countPins((data?.devices ?? []).map((d) => d.status)),
    [data]
  );

  const offCanvasDevices = React.useMemo(() => {
    if (!data) return [];
    const roomIds = new Set(data.scopes.flatMap((s) => s.rooms.map((r) => r.id)));
    return data.devices.filter((d) => !d.locationId || !roomIds.has(d.locationId));
  }, [data]);

  const pinPoint = React.useCallback(
    (device: FloorplanDeviceDTO): FloorplanPoint => {
      if (dragging?.deviceId === device.id) return dragging.point;
      const override = overrides[device.id];
      if (override) return override;
      if (device.floorplanX !== null && device.floorplanY !== null) {
        return { x: device.floorplanX, y: device.floorplanY };
      }
      const room = device.locationId ? roomById.get(device.locationId) : undefined;
      if (!room) return { x: 50, y: 50 };
      const inRoom = scopeDevices.filter((d) => d.locationId === room.id);
      return fallbackPinPosition(room.rect, inRoom.indexOf(device), inRoom.length);
    },
    [dragging, overrides, roomById, scopeDevices]
  );

  const savePin = React.useCallback(
    async (device: FloorplanDeviceDTO, point: FloorplanPoint) => {
      setOverrides((prev) => ({ ...prev, [device.id]: point }));
      setSavingPin(device.id);
      try {
        await api(`/api/floorplan/devices/${device.id}`, {
          method: 'PATCH',
          body: JSON.stringify(point),
        });
        toast.success(`${device.name} pin saved`, {
          description: `Position ${point.x.toFixed(0)}%, ${point.y.toFixed(0)}% of ${scope?.name ?? 'the floor'}.`,
        });
        refresh();
      } catch (e) {
        setOverrides((prev) => {
          const next = { ...prev };
          delete next[device.id];
          return next;
        });
        toast.error('Could not save pin position', {
          description: e instanceof Error ? e.message : 'Request failed',
        });
      } finally {
        setSavingPin(null);
      }
    },
    [refresh, scope]
  );

  const pointFromEvent = (e: React.PointerEvent): FloorplanPoint | null => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: clampPercent(((e.clientX - rect.left) / rect.width) * 100),
      y: clampPercent(((e.clientY - rect.top) / rect.height) * 100),
    };
  };

  const onPinPointerDown = (device: FloorplanDeviceDTO) => (e: React.PointerEvent) => {
    if (!scope) return;
    setPicked({ scopeId: scope.id, deviceId: device.id });
    if (!editMode || !data?.actor.canEdit) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDragging({ deviceId: device.id, point: pinPoint(device), moved: false });
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const point = pointFromEvent(e);
    if (point) setDragging({ ...dragging, point, moved: true });
  };

  const onCanvasPointerUp = () => {
    if (!dragging) return;
    const device = scopeDevices.find((d) => d.id === dragging.deviceId);
    const { point, moved } = dragging;
    setDragging(null);
    if (device && moved) {
      void savePin(device, {
        x: Math.round(point.x * 100) / 100,
        y: Math.round(point.y * 100) / 100,
      });
    }
  };

  /** Arrow-key nudging in edit mode, saved after a short pause. */
  const onPinKeyDown = (device: FloorplanDeviceDTO) => (e: React.KeyboardEvent) => {
    if (!editMode || !data?.actor.canEdit) return;
    const step = e.shiftKey ? 5 : 1;
    const delta: Record<string, FloorplanPoint> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const current = pinPoint(device);
    const next = {
      x: Math.round(clampPercent(current.x + d.x) * 100) / 100,
      y: Math.round(clampPercent(current.y + d.y) * 100) / 100,
    };
    setOverrides((prev) => ({ ...prev, [device.id]: next }));
    clearTimeout(nudgeTimers.current[device.id]);
    nudgeTimers.current[device.id] = setTimeout(() => void savePin(device, next), 700);
  };

  const saveImage = async () => {
    if (!scope) return;
    setSavingImage(true);
    try {
      await api(`/api/floorplan/scopes/${scope.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: (imageDraft ?? '').trim() || null }),
      });
      toast.success(
        imageDraft?.trim() ? `${scope.name} background image saved` : `${scope.name} image cleared`
      );
      setImageDraft(null);
      setImageBroken(null);
      refresh();
    } catch (e) {
      toast.error('Could not save background image', {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setSavingImage(false);
    }
  };

  const acknowledge = async (device: FloorplanDeviceDTO) => {
    if (!device.activeAlert) return;
    setAcking(true);
    try {
      await api(`/api/alerts/${device.activeAlert.id}/acknowledge`, { method: 'PATCH' });
      toast.success(`Acknowledged: ${device.activeAlert.ruleName}`);
      refresh();
      qc.invalidateQueries({ queryKey: ['alerts'] });
    } catch (e) {
      toast.error('Could not acknowledge alert', {
        description: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      setAcking(false);
    }
  };

  const jumpToLocation = (node: LocationTreeNodeDTO) => {
    if (!data) return;
    const asScope = data.scopes.find((s) => s.id === node.id);
    if (asScope) {
      setPickedScopeId(asScope.id);
      setPicked(null);
      return;
    }
    const owner = data.scopes.find((s) => s.rooms.some((r) => r.id === node.id));
    if (owner) {
      setPickedScopeId(owner.id);
      const first = data.devices.find((d) => d.locationId === node.id);
      setPicked(first ? { scopeId: owner.id, deviceId: first.id } : null);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:p-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="aspect-[4/5] w-full sm:aspect-[16/10]" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:p-6">
        <Card className="flex flex-col items-start gap-3 p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="size-4 text-warning" /> Could not load the floorplan
          </p>
          <p className="text-sm text-text-muted">
            {error instanceof Error ? error.message : 'Request failed'}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const canEdit = data.actor.canEdit;
  const unplacedCount = scopeDevices.filter(
    (d) => d.floorplanX === null && !overrides[d.id]
  ).length;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          Overview <span className="mx-0.5">›</span> Floorplan
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Map &amp; Floorplan
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          {data.organization.name}
          {scope ? ` · ${scope.name}` : ''} — pins coloured by live status.
          {canEdit ? ' Drag in edit mode to reposition.' : ''}
        </p>
      </div>

      {/* Toolbar: floor tabs, fleet counts, edit toggle */}
      <div className="flex flex-wrap items-center gap-2">
        {data.scopes.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setPickedScopeId(s.id);
              setPicked(null);
              setImageDraft(null);
            }}
            className={cn(
              'rounded-lg px-3.5 py-2 text-sm transition-colors',
              scope?.id === s.id
                ? 'bg-accent font-medium text-accent-foreground'
                : 'border border-border text-text-secondary hover:bg-muted hover:text-foreground'
            )}
            aria-pressed={scope?.id === s.id}
          >
            {s.name}
          </button>
        ))}

        <div
          className="ml-auto flex flex-wrap items-center gap-2"
          title="Fleet status across all floors"
        >
          <CountPill bucket="online" count={fleetCounts.online} label="online" />
          {fleetCounts.warning > 0 && (
            <CountPill bucket="warning" count={fleetCounts.warning} label="warning" />
          )}
          {fleetCounts.critical > 0 && (
            <CountPill bucket="critical" count={fleetCounts.critical} label="critical" />
          )}
          {fleetCounts.offline > 0 && (
            <CountPill bucket="offline" count={fleetCounts.offline} label="offline" />
          )}
          <Button
            variant={editMode ? 'default' : 'outline'}
            size="sm"
            className="h-9"
            disabled={!canEdit}
            title={
              canEdit
                ? undefined
                : `Role ${data.actor.role} cannot edit the layout — ENGINEER or above required`
            }
            onClick={() => setEditMode((v) => !v)}
          >
            {editMode ? <Check className="size-3.5" /> : <Pencil className="size-3.5" />}
            {editMode ? 'Done editing' : 'Edit layout'}
          </Button>
        </div>
      </div>

      {!canEdit && (
        <p className="text-xs text-text-muted">
          You can view the floorplan as {data.actor.role}. Editing the layout needs ENGINEER or
          above.
        </p>
      )}

      {/* Edit-mode panel */}
      {editMode && scope && (
        <Card className="flex flex-col gap-3 p-4">
          <p className="flex items-center gap-2 text-sm text-text-secondary">
            <MapPin className="size-4 shrink-0 text-accent" />
            Drag pins to reposition — each drop saves immediately. Arrow keys nudge a focused pin
            (Shift for bigger steps).
            {unplacedCount > 0 &&
              ` ${unplacedCount} pin${unplacedCount === 1 ? ' is' : 's are'} unplaced and shown at a fallback spot in ${unplacedCount === 1 ? 'its' : 'their'} room.`}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor="floorplan-image-url"
              className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-text-secondary"
            >
              <ImageIcon className="size-3.5" /> Background image URL
            </label>
            <Input
              id="floorplan-image-url"
              value={imageDraft ?? scope.imageUrl ?? ''}
              onChange={(e) => setImageDraft(e.target.value)}
              placeholder="https://…/ground-floor.png (empty clears it)"
              className="h-9 flex-1"
            />
            <Button
              size="sm"
              className="h-9 shrink-0"
              disabled={savingImage || imageDraft === null}
              onClick={saveImage}
            >
              {savingImage && <Loader2 className="size-3.5 animate-spin" />}
              Save image
            </Button>
          </div>
          <p className="text-xs text-text-muted">
            The image is linked by URL and stored on the {scope.name} location — no file upload or
            blob storage is configured, so host the plan image somewhere reachable over https.
          </p>
        </Card>
      )}

      {!scope ? (
        <Card className="flex flex-col items-start gap-2 p-6">
          <p className="text-sm font-medium">No floors yet</p>
          <p className="text-sm text-text-muted">
            Add a FLOOR location with ROOM children under it and its devices will appear here as
            pins. The location tree below shows what exists today.
          </p>
        </Card>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Canvas */}
          <div className="min-w-0">
            <div
              ref={canvasRef}
              role="application"
              aria-label={`${scope.name} floorplan canvas`}
              className={cn(
                'relative aspect-[4/5] w-full overflow-hidden rounded-xl border bg-card sm:aspect-[16/10]',
                editMode && 'border-accent/50'
              )}
              style={{
                backgroundImage:
                  'linear-gradient(to right, var(--border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--border-subtle) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
                touchAction: dragging ? 'none' : undefined,
              }}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
            >
              {scope.imageUrl && imageBroken !== scope.id && (
                // Plain img: the URL is user-supplied metadata, not a Next
                // image-optimizer source.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scope.imageUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover opacity-40"
                  onError={() => setImageBroken(scope.id)}
                />
              )}

              {scope.rooms.map((room) => (
                <RoomBox
                  key={room.id}
                  room={room}
                  deviceCount={scopeDevices.filter((d) => d.locationId === room.id).length}
                />
              ))}

              {scope.rooms.length === 0 && (
                <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-text-muted">
                  {scope.name} has no rooms yet. Add ROOM locations under this floor to place
                  devices.
                </p>
              )}
              {scope.rooms.length > 0 && scopeDevices.length === 0 && (
                <p className="absolute inset-x-0 bottom-3 text-center text-xs text-text-muted">
                  No devices in {scope.name} rooms yet.
                </p>
              )}

              {scopeDevices.map((device) => {
                const point = pinPoint(device);
                const meta = DEVICE_STATUS_META[device.status];
                const reading = primaryReading(device.readings);
                const isSelected = selected?.id === device.id;
                // Right-edge pins label below instead of left, so long
                // chips never run over the neighbouring room's chip.
                const chipBelow = point.x > 70;
                return (
                  <button
                    key={device.id}
                    type="button"
                    aria-label={`${device.name}, ${meta.label}${reading ? `, ${formatReading(reading)}` : ''}${editMode ? '. Drag or use arrow keys to move.' : ''}`}
                    title={pinChipLabel(device.name, device.status, reading)}
                    className={cn(
                      'absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring',
                      editMode && canEdit ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                      isSelected && 'z-20'
                    )}
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                    onPointerDown={onPinPointerDown(device)}
                    onKeyDown={onPinKeyDown(device)}
                    onClick={() => setPicked({ scopeId: scope.id, deviceId: device.id })}
                  >
                    <span
                      className={cn(
                        'block size-3.5 rounded-full border-2 border-background',
                        isSelected && 'ring-2 ring-foreground/70 ring-offset-2 ring-offset-card',
                        editMode && 'ring-1 ring-dashed ring-foreground/40'
                      )}
                      style={{
                        backgroundColor: meta.dot,
                        boxShadow: `0 0 0 6px color-mix(in oklch, ${meta.dot} 22%, transparent)`,
                      }}
                    />
                    <span
                      className={cn(
                        'absolute hidden max-w-56 truncate whitespace-nowrap rounded-md border bg-popover/95 px-2 py-1 text-[11px] text-popover-foreground shadow-sm md:block',
                        chipBelow
                          ? 'left-1/2 top-4 -translate-x-1/2'
                          : 'left-4 top-1/2 -translate-y-1/2',
                        isSelected && 'border-foreground/30 font-medium'
                      )}
                    >
                      {pinChipLabel(device.name, device.status, reading)}
                      {savingPin === device.id && ' · saving…'}
                    </span>
                  </button>
                );
              })}
            </div>

            {scope.imageUrl && imageBroken === scope.id && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-warning">
                <AlertTriangle className="size-3.5 shrink-0" />
                Background image failed to load ({scope.imageUrl}). Rooms and pins are unaffected.
              </p>
            )}
            {offCanvasDevices.length > 0 && (
              <p className="mt-2 text-xs text-text-muted">
                Not on a floor canvas: {offCanvasDevices.map((d) => d.name).join(', ')} — assign
                them to a room under a floor to pin them.
              </p>
            )}
          </div>

          {/* Selected-device drawer + location tree */}
          <Card className="p-5">
            {selected ? (
              <DeviceDrawer
                device={selected}
                canAck={roleAtLeast(data.actor.role, 'OPERATOR')}
                acking={acking}
                onOpen={() => openDevice(selected.id)}
                onAcknowledge={() => acknowledge(selected)}
              />
            ) : (
              <div>
                <p className="text-sm font-medium">No device selected</p>
                <p className="mt-1 text-sm text-text-muted">
                  {scope.name} has no devices to show yet.
                </p>
              </div>
            )}

            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-2 text-xs font-medium text-text-secondary">Locations</p>
              <LocationTree nodes={data.tree} activeScopeId={scope.id} onJump={jumpToLocation} />
            </div>
          </Card>
        </div>
      )}

      {!scope && data.tree.length > 0 && (
        <Card className="p-5">
          <p className="mb-2 text-xs font-medium text-text-secondary">Locations</p>
          <LocationTree nodes={data.tree} activeScopeId={null} onJump={jumpToLocation} />
        </Card>
      )}
    </div>
  );
}

function CountPill({
  bucket,
  count,
  label,
}: {
  bucket: 'online' | 'warning' | 'critical' | 'offline';
  count: number;
  label: string;
}) {
  const classes = {
    online: 'border-success/40 bg-success/10 text-success',
    warning: 'border-warning/40 bg-warning/10 text-warning',
    critical: 'border-danger/40 bg-danger/10 text-danger',
    offline: 'border-border bg-muted text-text-muted',
  }[bucket];
  const dot = {
    online: 'bg-success',
    warning: 'bg-warning',
    critical: 'bg-danger',
    offline: 'bg-text-muted',
  }[bucket];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums',
        classes
      )}
    >
      <span className={cn('size-1.5 rounded-full', dot)} />
      {count} {label}
    </span>
  );
}

function RoomBox({ room, deviceCount }: { room: FloorplanRoomDTO; deviceCount: number }) {
  return (
    <div
      className="absolute rounded-lg border border-border bg-background/30"
      style={{
        left: `${room.rect.x}%`,
        top: `${room.rect.y}%`,
        width: `${room.rect.w}%`,
        height: `${room.rect.h}%`,
      }}
    >
      <p className="truncate px-2.5 pt-2 text-[10px] font-medium uppercase tracking-wider text-text-muted">
        {room.name}
        {deviceCount > 1 && <span className="normal-case tracking-normal"> · {deviceCount}</span>}
      </p>
    </div>
  );
}

function DeviceDrawer({
  device,
  canAck,
  acking,
  onOpen,
  onAcknowledge,
}: {
  device: FloorplanDeviceDTO;
  canAck: boolean;
  acking: boolean;
  onOpen: () => void;
  onAcknowledge: () => void;
}) {
  const meta = DEVICE_STATUS_META[device.status];
  const readings = drawerReadings(device);
  const alert = device.activeAlert;
  const placed = device.floorplanX !== null && device.floorplanY !== null;

  return (
    <div>
      <Badge variant="outline" className={cn('gap-1.5', meta.bg, meta.border, meta.color)}>
        <span className="size-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
        {meta.label}
      </Badge>
      <h3 className="mt-2.5 text-lg font-semibold leading-snug">{device.name}</h3>
      <p className="mt-0.5 text-sm text-text-muted">
        {device.locationName ?? 'No location'} · {device.type}
      </p>
      <p className="text-sm text-text-muted">
        Last seen {device.lastSeen ? timeAgo(device.lastSeen) : 'never'}
        {device.signal !== null && ` · ${device.signal} dBm`}
      </p>

      {readings.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {readings.map((r) => (
            <div key={r.sensorKey} className="min-w-0">
              <p className="truncate text-xs text-text-muted">{r.label}</p>
              <p className="text-2xl font-semibold tabular-nums">{formatReading(r)}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-text-muted">No telemetry reported yet.</p>
      )}

      {alert && (
        <p className="mt-4 flex items-start gap-2 text-sm text-text-secondary">
          <AlertTriangle
            className={cn(
              'mt-0.5 size-4 shrink-0',
              alert.severity === 'CRITICAL' ? 'text-danger' : 'text-warning'
            )}
          />
          <span>
            {alert.message}{' '}
            <span className="text-text-muted">
              ({alert.message.startsWith(alert.ruleName) ? '' : `${alert.ruleName} · `}
              {timeAgo(alert.triggeredAt)})
            </span>
          </span>
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" className="h-9" onClick={onOpen}>
          Open device
        </Button>
        {alert && (
          <Button
            size="sm"
            variant="outline"
            className="h-9"
            disabled={acking || alert.status !== 'TRIGGERED' || !canAck}
            title={
              !canAck
                ? 'Acknowledging alerts needs OPERATOR or above'
                : alert.status !== 'TRIGGERED'
                  ? 'Already acknowledged'
                  : undefined
            }
            onClick={onAcknowledge}
          >
            {acking && <Loader2 className="size-3.5 animate-spin" />}
            {alert.status === 'TRIGGERED' ? 'Acknowledge' : 'Acknowledged'}
          </Button>
        )}
      </div>

      <dl className="mt-4 space-y-1.5 text-xs text-text-muted">
        {device.battery !== null && (
          <div className="flex items-center gap-1.5">
            <Battery className="size-3.5" /> Battery {Math.round(device.battery)}%
          </div>
        )}
        {device.signal !== null && (
          <div className="flex items-center gap-1.5">
            <Signal className="size-3.5" /> Signal {device.signal} dBm
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <MapPin className="size-3.5" />
          {placed
            ? `Pin at ${device.floorplanX?.toFixed(0)}%, ${device.floorplanY?.toFixed(0)}% of the floor`
            : 'Pin not placed yet — drag it in edit mode'}
        </div>
      </dl>
    </div>
  );
}

function LocationTree({
  nodes,
  activeScopeId,
  onJump,
}: {
  nodes: LocationTreeNodeDTO[];
  activeScopeId: string | null;
  onJump: (node: LocationTreeNodeDTO) => void;
}) {
  const [collapsed, setCollapsed] = React.useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const render = (node: LocationTreeNodeDTO, depth: number): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsed.has(node.id);
    const countLabel =
      node.totalDeviceCount === 0
        ? ''
        : node.offlineCount === node.totalDeviceCount
          ? ` (${node.offlineCount} offline)`
          : ` (${node.totalDeviceCount} device${node.totalDeviceCount === 1 ? '' : 's'}${node.offlineCount > 0 ? ` · ${node.offlineCount} offline` : ''})`;
    return (
      <li key={node.id}>
        <div
          className={cn(
            'flex items-center gap-1 rounded-md py-1 pr-1 text-sm',
            node.id === activeScopeId && 'font-medium text-foreground'
          )}
          style={{ paddingLeft: `${depth * 14}px` }}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${node.name}`}
              aria-expanded={!isCollapsed}
              className="shrink-0 rounded p-0.5 text-text-muted hover:bg-muted"
              onClick={() => toggle(node.id)}
            >
              {isCollapsed ? (
                <ChevronRight className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="w-[18px] shrink-0" />
          )}
          <button
            type="button"
            className="min-w-0 truncate text-left text-text-secondary hover:text-foreground"
            onClick={() => onJump(node)}
            title={
              node.type === 'FLOOR'
                ? `Show ${node.name}`
                : node.type === 'ROOM' || node.type === 'ZONE'
                  ? `Jump to ${node.name}`
                  : node.name
            }
          >
            {node.name}
            <span className="text-text-muted">{countLabel}</span>
          </button>
        </div>
        {hasChildren && !isCollapsed && (
          <ul>{node.children.map((child) => render(child, depth + 1))}</ul>
        )}
      </li>
    );
  };

  return <ul>{nodes.map((node) => render(node, 0))}</ul>;
}
