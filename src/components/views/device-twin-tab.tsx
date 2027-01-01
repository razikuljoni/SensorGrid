'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { useDeviceTwin, qk } from '@/lib/hooks';
import { timeAgo, formatTime, formatTimeShort } from '@/lib/status';
import { computeTwinDelta, diffDesired, twinValuesEqual, type TwinState } from '@/lib/twin';
import type { DeviceDTO, TwinSyncStatus } from '@/lib/types';
import { DeviceStatusBadge } from '@/components/aether/status-badge';
import { useToast } from '@/hooks/use-toast';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import {
  AlertTriangle,
  Braces,
  CheckCircle2,
  ListTree,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';

// ─── Device Twin tab ─────────────────────────────────────────────────────────
// Desired vs reported state with a pending-delta editor: edit desired values,
// see exactly what differs from what the device reported, then apply the
// delta — which dispatches a Command carrying only the pending keys.

export function DeviceTwinTab({ device }: { device: DeviceDTO }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: twin, isLoading, isError, refetch } = useDeviceTwin(device.id);

  const [draft, setDraft] = React.useState<TwinState>({});
  const [dirty, setDirty] = React.useState(false);
  const [jsonMode, setJsonMode] = React.useState(false);
  const [jsonDraft, setJsonDraft] = React.useState('');
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<'apply' | 'save' | null>(null);
  const [newKey, setNewKey] = React.useState('');
  const [newValue, setNewValue] = React.useState('');

  // Adopt the saved desired state whenever it changes server-side, unless the
  // operator is mid-edit — never clobber an unsaved draft on refetch.
  const savedDesired = twin?.desired;
  React.useEffect(() => {
    if (savedDesired && !dirty) {
      setDraft({ ...savedDesired });
      setJsonDraft(JSON.stringify(savedDesired, null, 2));
    }
  }, [savedDesired, dirty]);

  React.useEffect(() => {
    setDirty(false);
    setJsonMode(false);
    setJsonError(null);
  }, [device.id]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (isError || !twin) {
    return (
      <Card className="flex flex-col items-center gap-3 p-12 text-center">
        <AlertTriangle className="size-6 text-warning" />
        <div>
          <p className="text-sm font-medium">Couldn&apos;t load the device twin</p>
          <p className="text-xs text-text-muted">The twin service did not respond.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  const reported = twin.reported;
  const draftDelta = computeTwinDelta(draft, reported);
  const unsaved = diffDesired(twin.desired, draft);
  const canEdit = twin.canEdit;
  const offline = device.status === 'OFFLINE';

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: qk.deviceTwin(device.id) });
    qc.invalidateQueries({ queryKey: qk.device(device.id) });
    qc.invalidateQueries({ queryKey: qk.deviceHistory(device.id) });
    qc.invalidateQueries({ queryKey: qk.deviceCommands(device.id) });
  };

  const setValue = (key: string, value: unknown) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const removeKey = (key: string) => {
    setDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDirty(true);
  };

  const addKey = () => {
    const key = newKey.trim();
    if (!key) return;
    if (key in draft) {
      toast({ title: 'Property already exists', description: `"${key}" is already in desired state.` });
      return;
    }
    setValue(key, parseLooseValue(newValue));
    setNewKey('');
    setNewValue('');
  };

  const discard = () => {
    setDraft({ ...twin.desired });
    setJsonDraft(JSON.stringify(twin.desired, null, 2));
    setJsonError(null);
    setDirty(false);
  };

  const toggleJsonMode = () => {
    if (!jsonMode) {
      setJsonDraft(JSON.stringify(draft, null, 2));
      setJsonError(null);
      setJsonMode(true);
      return;
    }
    try {
      const parsed = JSON.parse(jsonDraft);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Desired state must be a JSON object.');
      }
      setDraft(parsed);
      setDirty(true);
      setJsonError(null);
      setJsonMode(false);
    } catch (e) {
      setJsonError((e as Error).message);
    }
  };

  const submit = async (mode: 'apply' | 'save') => {
    let desired = draft;
    if (jsonMode) {
      try {
        desired = JSON.parse(jsonDraft);
      } catch (e) {
        setJsonError((e as Error).message);
        return;
      }
    }
    setBusy(mode);
    try {
      const r = await fetch(
        mode === 'apply' ? `/api/devices/${device.id}/twin/apply` : `/api/devices/${device.id}/twin`,
        {
          method: mode === 'apply' ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ desired }),
        }
      );
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? 'Twin update failed');

      setDirty(false);
      if (mode === 'save') {
        toast({
          title: 'Desired state saved',
          description:
            j.pendingCount > 0
              ? `${j.pendingCount} ${j.pendingCount === 1 ? 'property is' : 'properties are'} pending — apply the delta to send ${j.pendingCount === 1 ? 'it' : 'them'}.`
              : 'Device already reports the desired state.',
        });
      } else if (j.outcome === 'command-sent') {
        toast({
          title: 'Delta sent as command',
          description: `Waiting for ${device.name} to acknowledge.`,
        });
        // The engine ack lands about a second later; refresh again so the
        // sync status and history flip to Applied without a manual reload.
        window.setTimeout(invalidate, 1400);
      } else if (j.outcome === 'pending-offline') {
        toast({
          title: 'Delta pending',
          description: `${device.name} is offline — the desired state is saved and applies on reconnect.`,
        });
      } else {
        toast({ title: 'Already in sync', description: 'No delta to send.' });
      }
      invalidate();
    } catch (e) {
      toast({ title: 'Twin update failed', description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          Devices <span aria-hidden="true">›</span> {device.name} <span aria-hidden="true">›</span>{' '}
          Twin
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Device Twin</h2>
        <p className="mt-1 text-sm text-text-muted">
          Desired vs reported state for {device.name} · {device.type}
          {device.location ? ` · ${device.location.name}` : ''}
        </p>
      </div>

      {/* Sync summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Sync status">
          {draftDelta.length > 0 ? (
            <>
              <span className="text-warning">
                {draftDelta.length} pending
              </span>
              <span className="text-[11px] text-text-muted">
                {unsaved.length > 0 ? 'Includes unsaved edits' : 'Delta waiting for device'}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-success">
                <CheckCircle2 className="size-5" /> In sync
              </span>
              <span className="text-[11px] text-text-muted">Device reports the desired state</span>
            </>
          )}
        </StatCard>
        <StatCard label="Last reported">
          <span>{timeAgo(twin.updatedAt)}</span>
          <span className="text-[11px] text-text-muted">{formatTime(twin.updatedAt, false)}</span>
        </StatCard>
        <StatCard label="Twin version">
          <span>v{twin.version}</span>
          <span className="text-[11px] text-text-muted">
            {unsaved.length > 0 ? `${unsaved.length} unsaved change${unsaved.length === 1 ? '' : 's'}` : 'Desired state saved'}
          </span>
        </StatCard>
        <StatCard label="Connection">
          <span className="w-fit"><DeviceStatusBadge status={device.status} size="sm" /></span>
          <span className="text-[11px] text-text-muted">
            {[
              device.signal !== null ? `${device.signal} dBm` : null,
              device.battery !== null ? `battery ${Math.round(device.battery)}%` : 'mains powered',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </StatCard>
      </div>

      {!canEdit && (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-text-secondary">
          <Lock className="size-3.5 shrink-0" />
          Your role ({twin.role}) can view the twin but not edit desired state. OPERATOR or above
          can apply deltas.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Reported */}
        <Card className="gap-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Reported state</h3>
            <Badge variant="outline" className="text-[10px] text-text-muted">
              from device
            </Badge>
          </div>
          <Separator />
          {Object.keys(reported).length === 0 ? (
            <p className="py-8 text-center text-sm text-text-muted">
              The device has not reported any state yet.
            </p>
          ) : (
            <div className="overflow-x-auto font-mono text-xs leading-6">
              <span className="text-text-muted">{'{'}</span>
              {Object.entries(reported)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, value], i, entries) => {
                  const pending = key in draft && !twinValuesEqual(draft[key], value);
                  return (
                    <div key={key} className={cn('pl-4', pending && 'rounded bg-warning/10')}>
                      <span className="text-info">&quot;{key}&quot;</span>
                      <span className="text-text-muted">: </span>
                      <JsonValue value={value} />
                      {i < entries.length - 1 && <span className="text-text-muted">,</span>}
                    </div>
                  );
                })}
              <span className="text-text-muted">{'}'}</span>
            </div>
          )}
          <p className="text-[11px] text-text-muted">
            Sensor readings live here too — only desired properties count toward the pending delta.
          </p>
        </Card>

        {/* Desired editor */}
        <Card className="gap-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Desired state</h3>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs"
                onClick={toggleJsonMode}
                disabled={!canEdit}
              >
                {jsonMode ? <ListTree className="size-3.5" /> : <Braces className="size-3.5" />}
                {jsonMode ? 'Properties' : 'JSON'}
              </Button>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px]',
                  canEdit ? 'border-info/40 text-info' : 'text-text-muted'
                )}
              >
                {canEdit ? 'editable' : 'read-only'}
              </Badge>
            </div>
          </div>
          <Separator />

          {jsonMode ? (
            <div className="flex flex-col gap-2">
              <Textarea
                value={jsonDraft}
                onChange={(e) => {
                  setJsonDraft(e.target.value);
                  setDirty(true);
                  setJsonError(null);
                }}
                className="min-h-48 font-mono text-xs"
                spellCheck={false}
                aria-label="Desired state JSON"
                disabled={!canEdit}
              />
              {jsonError && <p className="text-xs text-danger">{jsonError}</p>}
            </div>
          ) : (
            <div className="flex flex-col gap-1 font-mono text-xs">
              <span className="text-text-muted">{'{'}</span>
              {Object.keys(draft).length === 0 && (
                <p className="pl-4 font-sans text-sm text-text-muted">
                  No desired properties yet. Add one below.
                </p>
              )}
              {Object.entries(draft)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, value]) => {
                  const hasReported = key in reported;
                  const pending = !hasReported || !twinValuesEqual(value, reported[key]);
                  return (
                    <div
                      key={key}
                      className={cn(
                        'flex flex-wrap items-center gap-x-2 gap-y-1 rounded px-2 py-1 pl-4',
                        pending && 'bg-warning/10'
                      )}
                    >
                      <span className="text-info">&quot;{key}&quot;</span>
                      <span className="text-text-muted">:</span>
                      <DesiredValueEditor
                        propKey={key}
                        value={value}
                        disabled={!canEdit}
                        onChange={(v) => setValue(key, v)}
                      />
                      {pending && (
                        <span className="rounded bg-warning/20 px-1.5 py-0.5 text-[10px] text-warning">
                          {hasReported ? `was ${formatValue(reported[key])}` : 'not reported yet'}
                        </span>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeKey(key)}
                          aria-label={`Remove ${key}`}
                          className="ml-auto rounded p-1 text-text-muted transition-colors hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              <span className="text-text-muted">{'}'}</span>

              {canEdit && (
                <div className="mt-2 flex flex-wrap items-center gap-2 font-sans">
                  <Input
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    placeholder="new property"
                    aria-label="New property name"
                    className="h-8 w-36 font-mono text-xs"
                  />
                  <Input
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder='value (10, true, "off")'
                    aria-label="New property value"
                    className="h-8 w-44 font-mono text-xs"
                    onKeyDown={(e) => e.key === 'Enter' && addKey()}
                  />
                  <Button size="sm" variant="outline" className="h-8 gap-1" onClick={addKey}>
                    <Plus className="size-3.5" /> Add
                  </Button>
                </div>
              )}
            </div>
          )}

          <Separator />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => submit('apply')}
              disabled={!canEdit || busy !== null || draftDelta.length === 0}
            >
              <Send className="size-3.5" />
              {busy === 'apply'
                ? 'Applying…'
                : offline
                  ? 'Apply delta — save for reconnect'
                  : 'Apply delta → send command'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => submit('save')}
              disabled={!canEdit || busy !== null || unsaved.length === 0}
            >
              <Save className="size-3.5" />
              {busy === 'save' ? 'Saving…' : 'Save desired'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5"
              onClick={discard}
              disabled={busy !== null || unsaved.length === 0}
            >
              <RotateCcw className="size-3.5" /> Discard
            </Button>
          </div>
          {offline && draftDelta.length > 0 && (
            <p className="text-xs text-warning">
              Device is offline — applying saves the desired state and keeps the delta pending until
              it reconnects.
            </p>
          )}
        </Card>
      </div>

      {/* Sync history */}
      <Card className="gap-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Sync history</h3>
          <span className="text-[11px] text-text-muted">{twin.history.length} entries</span>
        </div>
        <Separator />
        {twin.history.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-muted">
            No desired-state changes yet. Edits and applied deltas will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-36">Time</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead className="w-44">By</TableHead>
                  <TableHead className="w-28">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {twin.history.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-xs text-text-muted" title={entry.at}>
                      {historyTime(entry.at)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {entry.changes.length === 0
                        ? '—'
                        : entry.changes
                            .map(
                              (c) =>
                                `${c.key} ${c.from === undefined ? '→ ' : `${formatValue(c.from)} → `}${c.to === undefined ? '(removed)' : formatValue(c.to)}`
                            )
                            .join(' · ')}
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">{entry.actorName}</TableCell>
                    <TableCell>
                      <SyncStatusBadge status={entry.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}

function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Card className="gap-1 p-4">
      <span className="text-xs text-text-muted">{label}</span>
      <div className="flex flex-col gap-0.5 text-xl font-semibold tabular-nums tracking-tight">
        {children}
      </div>
    </Card>
  );
}

const SYNC_STATUS_META: Record<TwinSyncStatus, { label: string; className: string }> = {
  APPLIED: { label: 'Applied', className: 'border-success/30 bg-success/10 text-success' },
  PENDING: { label: 'Pending', className: 'border-warning/30 bg-warning/10 text-warning' },
  SUPERSEDED: { label: 'Superseded', className: 'border-warning/30 bg-warning/10 text-warning' },
  FAILED: { label: 'Failed', className: 'border-danger/30 bg-danger/10 text-danger' },
  SAVED: { label: 'Saved', className: 'border-border bg-muted text-text-secondary' },
};

function SyncStatusBadge({ status }: { status: TwinSyncStatus }) {
  const meta = SYNC_STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

function JsonValue({ value }: { value: unknown }) {
  if (typeof value === 'string') return <span className="text-success">&quot;{value}&quot;</span>;
  if (typeof value === 'number') return <span className="text-warning">{value}</span>;
  if (typeof value === 'boolean') return <span className="text-info">{String(value)}</span>;
  return <span className="text-text-secondary">{JSON.stringify(value)}</span>;
}

function DesiredValueEditor({
  propKey,
  value,
  disabled,
  onChange,
}: {
  propKey: string;
  value: unknown;
  disabled: boolean;
  onChange: (value: unknown) => void;
}) {
  if (typeof value === 'boolean') {
    return (
      <span className="inline-flex items-center gap-2">
        <Switch
          checked={value}
          onCheckedChange={onChange}
          disabled={disabled}
          aria-label={`${propKey} value`}
        />
        <span className={value ? 'text-success' : 'text-text-muted'}>{String(value)}</span>
      </span>
    );
  }
  if (typeof value === 'number') {
    return (
      <Input
        type="number"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        disabled={disabled}
        aria-label={`${propKey} value`}
        className="h-7 w-24 px-2 font-mono text-xs text-warning"
      />
    );
  }
  if (typeof value === 'string') {
    return (
      <span className="inline-flex items-center gap-1">
        <span className="text-success">&quot;</span>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-label={`${propKey} value`}
          className="h-7 w-28 px-2 font-mono text-xs text-success"
        />
        <span className="text-success">&quot;</span>
      </span>
    );
  }
  return (
    <Textarea
      defaultValue={JSON.stringify(value)}
      onBlur={(e) => {
        try {
          onChange(JSON.parse(e.target.value));
        } catch {
          /* keep the previous value; JSON mode shows the error properly */
        }
      }}
      disabled={disabled}
      aria-label={`${propKey} value`}
      className="min-h-7 w-48 px-2 py-1 font-mono text-xs"
      rows={1}
    />
  );
}

function parseLooseValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function formatValue(value: unknown): string {
  if (value === undefined) return '∅';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function historyTime(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return formatTimeShort(date);
  if (sameDay(date, yesterday)) return 'Yesterday';
  return formatTime(iso, false);
}
