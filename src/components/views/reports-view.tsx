'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Download,
  FileText,
  Loader2,
  MailWarning,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Zap,
  Activity,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { qk, useReports } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import {
  RANGE_PRESETS,
  REPORT_KIND_LABEL,
  formatBytes,
  type ReportKind,
  type ReportSchedule,
} from '@/lib/reports';
import type { ReportConfigDTO } from '@/lib/types';

// ─── Reports & Exports ───────────────────────────────────────────────────────
// Real downloads (telemetry raw/hourly-aggregate, alert history, energy kWh,
// fleet health), saved/scheduled configs and the recent-exports log.
// Scheduled runs are executed by the cron endpoint and land here + as an
// in-app notification — email is not configured, and the screen says so
// instead of pretending a summary was mailed.

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
  return j as T;
}

/** POST an export and save the returned file; returns row count for the toast. */
async function downloadExport(path: string, body?: unknown): Promise<{ rows: string | null }> {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    throw new Error(j?.error ?? `Export failed (${r.status})`);
  }
  const disposition = r.headers.get('content-disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'sensorgrid-export.csv';
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return { rows: r.headers.get('x-report-rows') };
}

function dateTimeLabel(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

const pillSelectClass =
  'h-8 w-auto gap-1 rounded-full border-success/40 bg-success/10 px-3 text-xs font-medium text-success shadow-none [&_svg]:size-3';

interface ConfigForm {
  name: string;
  description: string;
  kind: ReportKind;
  format: 'csv' | 'json';
  rangeDays: number;
  deviceId: string; // 'all' = every device
  energyRate: string;
  schedule: ReportSchedule;
  scheduleTime: string;
  scheduleDay: number;
  recipients: string;
  enabled: boolean;
}

const EMPTY_FORM: ConfigForm = {
  name: '',
  description: '',
  kind: 'telemetry',
  format: 'csv',
  rangeDays: 7,
  deviceId: 'all',
  energyRate: '',
  schedule: 'weekly',
  scheduleTime: '08:00',
  scheduleDay: 1,
  recipients: '',
  enabled: true,
};

export function ReportsView() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useReports();
  const refresh = React.useCallback(() => qc.invalidateQueries({ queryKey: qk.reports }), [qc]);

  const [telemetryRange, setTelemetryRange] = React.useState(7);
  const [telemetryDevice, setTelemetryDevice] = React.useState('all');
  const [telemetryFormat, setTelemetryFormat] = React.useState<'csv' | 'json'>('csv');
  const [alertsRange, setAlertsRange] = React.useState(30);
  const [alertsDevice, setAlertsDevice] = React.useState('all');
  const [energyRange, setEnergyRange] = React.useState(30);
  const [energyDevice, setEnergyDevice] = React.useState('all');
  const [energyRate, setEnergyRate] = React.useState('');
  const [busyKind, setBusyKind] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ReportConfigDTO | null>(null);
  const [form, setForm] = React.useState<ConfigForm>(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<ReportConfigDTO | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const canManage = data?.actor.canManage ?? false;
  const devices = data?.devices ?? [];
  const powerDevices = devices.filter((d) => d.hasPowerSensor);

  const runQuickExport = async (
    kind: ReportKind,
    rangeDays: number,
    deviceId: string,
    format: 'csv' | 'json' = 'csv'
  ) => {
    setBusyKind(kind);
    try {
      const { rows } = await downloadExport('/api/reports/export', {
        kind,
        rangeDays,
        deviceId: deviceId === 'all' ? null : deviceId,
        format,
        energyRate: kind === 'energy' && energyRate ? Number(energyRate) : null,
      });
      toast.success(`${REPORT_KIND_LABEL[kind]} downloaded`, {
        description: rows
          ? `${Number(rows).toLocaleString()} rows · logged in Recent exports`
          : undefined,
      });
      await refresh();
    } catch (err) {
      toast.error('Export failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyKind(null);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (config: ReportConfigDTO) => {
    setEditing(config);
    setForm({
      name: config.name,
      description: config.description ?? '',
      kind: config.kind,
      format: config.format,
      rangeDays: config.rangeDays,
      deviceId: config.deviceId ?? 'all',
      energyRate: config.energyRate?.toString() ?? '',
      schedule: config.schedule,
      scheduleTime: config.scheduleTime,
      scheduleDay: config.scheduleDay ?? 1,
      recipients: config.recipients.join(', '),
      enabled: config.enabled,
    });
    setFormOpen(true);
  };

  const saveConfig = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      kind: form.kind,
      format: form.format,
      rangeDays: form.rangeDays,
      deviceId: form.deviceId === 'all' ? null : form.deviceId,
      energyRate: form.energyRate ? Number(form.energyRate) : null,
      schedule: form.schedule,
      scheduleTime: form.scheduleTime,
      scheduleDay: form.schedule === 'none' ? null : form.scheduleDay,
      recipients: form.recipients,
      enabled: form.enabled,
    };
    try {
      if (editing) {
        await api(`/api/reports/configs/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`“${form.name.trim()}” updated`);
      } else {
        await api('/api/reports/configs', { method: 'POST', body: JSON.stringify(payload) });
        toast.success(`“${form.name.trim()}” saved`, {
          description:
            form.schedule === 'none'
              ? 'Run it any time from this screen.'
              : 'The cron runner will generate it on schedule and notify you in-app.',
        });
      }
      setFormOpen(false);
      await refresh();
    } catch (err) {
      toast.error('Could not save report', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (config: ReportConfigDTO) => {
    setBusyId(config.id);
    try {
      await api(`/api/reports/configs/${config.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !config.enabled }),
      });
      toast.success(config.enabled ? `“${config.name}” paused` : `“${config.name}” resumed`);
      await refresh();
    } catch (err) {
      toast.error('Could not update report', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const runNow = async (config: ReportConfigDTO) => {
    setBusyId(config.id);
    try {
      const { rows } = await downloadExport(`/api/reports/configs/${config.id}/run`);
      toast.success(`“${config.name}” downloaded`, {
        description: rows ? `${Number(rows).toLocaleString()} rows` : undefined,
      });
      await refresh();
    } catch (err) {
      toast.error('Report run failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const deleteConfig = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await api(`/api/reports/configs/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`“${deleteTarget.name}” deleted`, {
        description: 'Past exports stay in the log.',
      });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast.error('Could not delete report', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 sm:p-6">
        <Skeleton className="h-16 w-72" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6">
        <Card className="p-6">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="size-4 text-warning" /> Reports unavailable
          </p>
          <p className="mt-1 text-sm text-text-muted">
            {error instanceof Error ? error.message : 'Could not load reports.'}
          </p>
          <Button className="mt-4" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const rangeSelect = (value: number, onChange: (days: number) => void, label: string) => (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger className={pillSelectClass} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {RANGE_PRESETS.map((preset) => (
          <SelectItem key={preset.id} value={String(preset.days)}>
            {preset.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const deviceSelect = (
    value: string,
    onChange: (id: string) => void,
    options: typeof devices,
    label: string
  ) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className="h-8 w-auto max-w-[180px] rounded-full px-3 text-xs shadow-none"
        aria-label={label}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All devices</SelectItem>
        {options.map((d) => (
          <SelectItem key={d.id} value={d.id}>
            {d.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          System <span className="mx-0.5">›</span> Reports
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Reports &amp; Exports</h2>
        <p className="mt-1 text-sm text-text-muted">
          Download telemetry and alert history, or schedule a summary.
        </p>
      </div>

      {/* Delivery honesty */}
      {!data.delivery.emailConfigured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-2.5 text-xs text-text-secondary">
          <MailWarning className="mt-0.5 size-3.5 shrink-0 text-warning" />
          <p>
            Email delivery is not configured (no mail provider), so scheduled reports are{' '}
            <span className="font-medium text-foreground">not emailed</span> — each run generates
            the file, logs it under Recent exports and posts an in-app notification. Recipients are
            stored for when email lands.
            {data.delivery.cronConfigured
              ? ' The cron runner is configured.'
              : ' Set CRON_SECRET and point a scheduler at /api/reports/cron to run schedules.'}
          </p>
        </div>
      )}

      {/* Quick exports */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col p-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <Activity className="size-4 text-primary" /> Telemetry export
          </h3>
          <p className="mt-1.5 flex-1 text-sm text-text-muted">
            All sensors, any range, CSV or JSON. Uses hourly aggregates for long ranges.
            {data.aggregates.hourBuckets > 0 && (
              <> {data.aggregates.hourBuckets.toLocaleString()} hourly buckets ready.</>
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {rangeSelect(telemetryRange, setTelemetryRange, 'Telemetry range')}
            {deviceSelect(telemetryDevice, setTelemetryDevice, devices, 'Telemetry device')}
            <Select
              value={telemetryFormat}
              onValueChange={(v) => setTelemetryFormat(v as 'csv' | 'json')}
            >
              <SelectTrigger
                className="h-8 w-auto rounded-full px-3 text-xs shadow-none"
                aria-label="Telemetry format"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              disabled={busyKind === 'telemetry'}
              onClick={() =>
                runQuickExport('telemetry', telemetryRange, telemetryDevice, telemetryFormat)
              }
            >
              {busyKind === 'telemetry' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              Export {telemetryFormat.toUpperCase()}
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 text-warning" /> Alert history
          </h3>
          <p className="mt-1.5 flex-1 text-sm text-text-muted">
            Triggered → acknowledged → resolved, with duration and who acted.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {rangeSelect(alertsRange, setAlertsRange, 'Alert range')}
            {deviceSelect(alertsDevice, setAlertsDevice, devices, 'Alert device')}
            <Button
              size="sm"
              disabled={busyKind === 'alerts'}
              onClick={() => runQuickExport('alerts', alertsRange, alertsDevice)}
            >
              {busyKind === 'alerts' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              Export CSV
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <Zap className="size-4 text-success" /> Energy summary
          </h3>
          <p className="mt-1.5 flex-1 text-sm text-text-muted">
            kWh and estimated cost per device, ready for a landlord or manager.
            {powerDevices.length === 0
              ? ' No device reports a power sensor yet.'
              : ` ${powerDevices.length} power-reporting device${powerDevices.length === 1 ? '' : 's'}.`}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {rangeSelect(energyRange, setEnergyRange, 'Energy range')}
            {deviceSelect(energyDevice, setEnergyDevice, powerDevices, 'Energy device')}
            <Input
              className="h-8 w-32 rounded-full px-3 text-xs"
              inputMode="decimal"
              placeholder={`Rate/kWh · ${data.defaultEnergyRate}`}
              value={energyRate}
              onChange={(e) => setEnergyRate(e.target.value)}
              aria-label="Price per kWh"
            />
            <Button
              size="sm"
              disabled={busyKind === 'energy'}
              onClick={() => runQuickExport('energy', energyRange, energyDevice)}
            >
              {busyKind === 'energy' ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              Export CSV
            </Button>
          </div>
        </Card>
      </div>

      {/* Saved & scheduled */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h3 className="font-semibold">Saved &amp; scheduled reports</h3>
          <Button size="sm" variant="outline" onClick={openCreate} disabled={!canManage}>
            <Plus className="size-3.5" /> New schedule
          </Button>
        </div>
        {!canManage && (
          <p className="px-5 pt-2 text-xs text-text-muted">
            Your role ({data.actor.role}) can download exports; scheduling needs Engineer or above.
          </p>
        )}
        <div className="overflow-x-auto px-2 pb-2 pt-3">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                <th className="px-3 py-2 font-medium">Report</th>
                <th className="px-3 py-2 font-medium">Schedule</th>
                <th className="px-3 py-2 font-medium">Recipients</th>
                <th className="px-3 py-2 font-medium">Last run</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {data.configs.map((config) => (
                <tr key={config.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-3.5">
                    <p className="font-medium">{config.name}</p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {config.description ??
                        `${REPORT_KIND_LABEL[config.kind]} · last ${config.rangeDays} days${config.deviceName ? ` · ${config.deviceName}` : ''}`}
                    </p>
                    {config.lastRunNote && (
                      <p
                        className="mt-0.5 max-w-[340px] truncate text-[11px] text-text-muted"
                        title={config.lastRunNote}
                      >
                        {config.lastRunNote}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-text-secondary">
                    {config.scheduleLabel}
                    {config.enabled && config.nextRunAt && (
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        Next {dateTimeLabel(config.nextRunAt)}
                      </p>
                    )}
                  </td>
                  <td
                    className="max-w-[220px] truncate px-3 py-3.5 text-text-secondary"
                    title={config.recipients.join(', ')}
                  >
                    {config.recipients.length ? config.recipients.join(', ') : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-text-secondary">
                    {dateTimeLabel(config.lastRunAt)}
                  </td>
                  <td className="px-3 py-3.5">
                    <Badge
                      variant="outline"
                      className={cn(
                        config.enabled && config.schedule !== 'none'
                          ? 'border-success/40 bg-success/10 text-success'
                          : 'border-border bg-muted/40 text-text-secondary'
                      )}
                    >
                      {config.schedule === 'none'
                        ? 'Manual'
                        : config.enabled
                          ? '● Active'
                          : 'Paused'}
                    </Badge>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        title="Run now and download"
                        disabled={!canManage || busyId === config.id}
                        onClick={() => runNow(config)}
                      >
                        {busyId === config.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Play className="size-3.5" />
                        )}
                      </Button>
                      {config.schedule !== 'none' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          title={config.enabled ? 'Pause schedule' : 'Resume schedule'}
                          disabled={!canManage || busyId === config.id}
                          onClick={() => toggleEnabled(config)}
                        >
                          {config.enabled ? (
                            <Pause className="size-3.5" />
                          ) : (
                            <Play className="size-3.5" />
                          )}
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        title="Edit report"
                        disabled={!canManage}
                        onClick={() => openEdit(config)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 text-danger hover:text-danger"
                        title="Delete report"
                        disabled={!canManage}
                        onClick={() => setDeleteTarget(config)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {data.configs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-text-muted">
                    No saved reports yet. Create one to schedule a recurring summary.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent exports */}
      <Card className="overflow-hidden">
        <h3 className="px-5 pt-5 font-semibold">Recent exports</h3>
        <div className="overflow-x-auto px-2 pb-2 pt-3">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-text-muted">
                <th className="px-3 py-2 font-medium">File</th>
                <th className="px-3 py-2 font-medium">Range</th>
                <th className="px-3 py-2 font-medium">Rows</th>
                <th className="px-3 py-2 font-medium">Size</th>
                <th className="px-3 py-2" aria-label="Download" />
              </tr>
            </thead>
            <tbody>
              {data.exports.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-3.5">
                    <p className="flex items-center gap-1.5 font-mono text-xs text-primary">
                      <FileText className="size-3.5 shrink-0 text-text-muted" />
                      {row.filename}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {row.configName ? `${row.configName} · ` : ''}
                      {row.source === 'scheduled'
                        ? 'Scheduled run'
                        : row.source === 'run-now'
                          ? 'Run now'
                          : 'Manual export'}
                      {row.deviceName ? ` · ${row.deviceName}` : ''} ·{' '}
                      {dateTimeLabel(row.createdAt)}
                      {row.status === 'FAILED' && (
                        <span className="text-danger"> · Failed: {row.error}</span>
                      )}
                    </p>
                  </td>
                  <td className="px-3 py-3.5 text-text-secondary">{row.rangeLabel}</td>
                  <td className="px-3 py-3.5 tabular-nums text-text-secondary">
                    {row.rowCount.toLocaleString()}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-text-secondary">
                    {formatBytes(row.byteSize)}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    {row.status === 'COMPLETED' ? (
                      <a
                        className="text-sm font-medium text-accent hover:underline"
                        href={`/api/reports/exports/${row.id}/download`}
                        download={row.filename}
                      >
                        Download
                      </a>
                    ) : (
                      <span className="text-sm text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {data.exports.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-sm text-text-muted">
                    No exports yet — run one above and it will be logged here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 text-[11px] text-text-muted">
          Re-download regenerates the file for the recorded window, so it reflects current data for
          that window.
        </p>
      </Card>

      {/* Create / edit dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit report' : 'New scheduled report'}</DialogTitle>
            <DialogDescription>
              The cron runner generates the file on schedule and notifies you in-app. Email is not
              configured, so recipients are stored but nothing is mailed yet. Times are UTC.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3.5">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Name</span>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Weekly fleet health"
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Description</span>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Offline devices, battery, alert count"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Report type</span>
                <Select
                  value={form.kind}
                  onValueChange={(v) => setForm({ ...form, kind: v as ReportKind })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(REPORT_KIND_LABEL) as ReportKind[]).map((kind) => (
                      <SelectItem key={kind} value={kind}>
                        {REPORT_KIND_LABEL[kind]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Range</span>
                <Select
                  value={String(form.rangeDays)}
                  onValueChange={(v) => setForm({ ...form, rangeDays: Number(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RANGE_PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={String(preset.days)}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Device</span>
                <Select
                  value={form.deviceId}
                  onValueChange={(v) => setForm({ ...form, deviceId: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All devices</SelectItem>
                    {devices.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Format</span>
                <Select
                  value={form.kind === 'energy' ? 'csv' : form.format}
                  onValueChange={(v) => setForm({ ...form, format: v as 'csv' | 'json' })}
                  disabled={form.kind === 'energy'}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </div>
            {form.kind === 'energy' && (
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Price per kWh</span>
                <Input
                  inputMode="decimal"
                  value={form.energyRate}
                  onChange={(e) => setForm({ ...form, energyRate: e.target.value })}
                  placeholder={`Default ${data.defaultEnergyRate}`}
                />
              </label>
            )}
            <div className="grid grid-cols-3 gap-3">
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Schedule</span>
                <Select
                  value={form.schedule}
                  onValueChange={(v) => setForm({ ...form, schedule: v as ReportSchedule })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Manual only</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              {form.schedule === 'weekly' && (
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Day</span>
                  <Select
                    value={String(form.scheduleDay)}
                    onValueChange={(v) => setForm({ ...form, scheduleDay: Number(v) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[
                        'Sunday',
                        'Monday',
                        'Tuesday',
                        'Wednesday',
                        'Thursday',
                        'Friday',
                        'Saturday',
                      ].map((day, i) => (
                        <SelectItem key={day} value={String(i)}>
                          {day}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              )}
              {form.schedule === 'monthly' && (
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Day of month</span>
                  <Input
                    type="number"
                    min={1}
                    max={28}
                    value={form.scheduleDay}
                    onChange={(e) => setForm({ ...form, scheduleDay: Number(e.target.value) || 1 })}
                  />
                </label>
              )}
              {form.schedule !== 'none' && (
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Time (UTC)</span>
                  <Input
                    type="time"
                    value={form.scheduleTime}
                    onChange={(e) => setForm({ ...form, scheduleTime: e.target.value })}
                  />
                </label>
              )}
            </div>
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Recipients</span>
              <Input
                value={form.recipients}
                onChange={(e) => setForm({ ...form, recipients: e.target.value })}
                placeholder="owner@sensorgrid.demo, rahim@sensorgrid.demo"
              />
              <span className="text-xs text-text-muted">
                Stored for email delivery once a mail provider is configured.
              </span>
            </label>
            <label className="flex items-center justify-between text-sm">
              <span className="font-medium">Schedule active</span>
              <Switch
                checked={form.enabled}
                onCheckedChange={(checked) => setForm({ ...form, enabled: checked })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveConfig} disabled={!form.name.trim() || saving}>
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              {editing ? 'Save changes' : 'Save schedule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleteTarget?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The schedule stops running. Past exports stay in the Recent exports log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteConfig}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
