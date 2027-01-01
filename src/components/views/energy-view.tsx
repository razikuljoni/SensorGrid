'use client';

import * as React from 'react';
import { Info, PlugZap, TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useEnergy } from '@/lib/hooks';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/lib/status';
import {
  ENERGY_RANGES,
  ENERGY_RANGE_LABEL,
  formatKwh,
  formatMoney,
  formatTariff,
  formatWatts,
  type EnergyRange,
} from '@/lib/energy';
import type { EnergyResponseDTO } from '@/lib/types';
import { EnergyTariffEditor } from '@/components/views/energy-tariff-editor';

// ─── Energy ──────────────────────────────────────────────────────────────────
// Overview > Energy. kWh is trapezoidal integration of the `power` sensor
// (same maths as the Reports energy export), cost is an estimate at the org
// tariff, and every number carries its coverage: gaps over 2h are not
// integrated across, devices without a power sensor are excluded, and live
// draw only counts readings fresh within 15 minutes. Nothing is invented.

const PREVIOUS_LABEL: Record<EnergyRange, string> = {
  today: 'vs yesterday (same hours)',
  '7d': 'vs previous 7 days',
  '30d': 'vs previous 30 days',
};

export function EnergyView() {
  const [range, setRange] = React.useState<EnergyRange>('7d');
  const { data, isLoading, isError, error, refetch } = useEnergy(range);
  const openDevice = useAppStore((s) => s.openDevice);

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <Skeleton className="h-16 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:p-6">
        <Card className="flex flex-col items-start gap-3 p-6">
          <p className="text-sm font-medium">Could not load energy</p>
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

  const { tariff, totals, live } = data;
  const top = data.devices[0] ?? null;
  const coverage = totals.coveragePercent;
  const partialCoverage = coverage !== null && coverage < 99.5;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Heading */}
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          Overview <span className="mx-0.5">›</span> Energy
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Energy</h2>
        <p className="mt-1 text-sm text-text-muted">
          From power telemetry — tariff {formatTariff(tariff.tariffPerKwh, tariff.currency)}
          {tariff.source !== 'organization' && ' (not saved yet)'} · days in {tariff.timezone}.
          Estimates, labelled as such.
        </p>
      </div>

      {/* Range tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Energy range">
        {ENERGY_RANGES.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={range === r}
            onClick={() => setRange(r)}
            className={cn(
              'rounded-lg px-3.5 py-2 text-sm transition-colors',
              range === r
                ? 'bg-accent font-medium text-accent-foreground'
                : 'border border-border text-text-secondary hover:bg-muted hover:text-foreground'
            )}
          >
            {ENERGY_RANGE_LABEL[r]}
          </button>
        ))}
        <p className="ml-auto text-xs text-text-muted">
          {data.live.powerDevices} of {data.totalDevices} devices report power
          {coverage !== null && ` · coverage ${coverage}% of window`}
        </p>
      </div>

      {data.devices.length === 0 ? (
        <Card className="flex flex-col items-start gap-2 p-6">
          <p className="flex items-center gap-2 text-sm font-medium">
            <PlugZap className="size-4 text-accent" /> No power-reporting devices yet
          </p>
          <p className="text-sm text-text-muted">
            Energy is integrated from the <span className="font-mono">power</span> sensor (watts).
            Add a power sensor to a device and its consumption, estimated cost and live draw will
            appear here. Devices without one are excluded — never estimated.
          </p>
        </Card>
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={`Consumed (${range === 'today' ? 'today' : range})`}
              value={
                <>
                  {formatKwh(totals.kwh)}{' '}
                  <span className="text-base font-normal text-text-muted">kWh</span>
                </>
              }
              sub={<ChangeLine data={data} />}
            />
            <KpiCard
              label="Estimated cost"
              value={formatMoney(totals.cost, tariff.currency)}
              sub={
                <>
                  at {formatTariff(tariff.tariffPerKwh, tariff.currency)} · estimate
                  {partialCoverage && ', lower bound (partial coverage)'}
                </>
              }
            />
            <KpiCard
              label="Live draw now"
              value={
                live.watts !== null ? (
                  <>
                    {Math.round(live.watts)}{' '}
                    <span className="text-base font-normal text-text-muted">W</span>
                  </>
                ) : (
                  '—'
                )
              }
              sub={
                live.watts !== null
                  ? `${live.reportingDevices} of ${live.powerDevices} devices reporting power`
                  : live.latestAt
                    ? `No fresh readings — last reported ${timeAgo(live.latestAt)}`
                    : 'No power readings yet'
              }
            />
            <KpiCard
              label="Top consumer"
              value={
                top ? (
                  <span className="text-xl leading-snug sm:text-2xl">{top.name}</span>
                ) : (
                  '—'
                )
              }
              sub={
                top
                  ? `${formatKwh(top.kwh)} kWh · ${top.sharePercent}% of total`
                  : 'No consumption recorded'
              }
            />
          </div>

          {/* Daily bars + per-device breakdown */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <DailyBars data={data} />
            <DeviceBreakdown data={data} onOpenDevice={openDevice} />
          </div>

          {/* Coverage / honesty footnote */}
          <p className="flex items-start gap-1.5 text-xs text-text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <span>
              kWh integrates power samples trapezoidally; gaps longer than 2 hours are not
              integrated across, so totals are a lower bound when coverage is partial (
              {totals.samples.toLocaleString()} samples, {totals.coveredHours} covered
              device-hours
              {coverage !== null && `, ${coverage}% coverage`}). Cost = kWh × tariff — an
              estimate, not a metered bill.
              {data.excludedDevices > 0 &&
                ` ${data.excludedDevices} device${data.excludedDevices === 1 ? '' : 's'} without a power sensor ${data.excludedDevices === 1 ? 'is' : 'are'} excluded — no invented numbers.`}
            </span>
          </p>
        </>
      )}

      {/* Tariff */}
      <Card className="p-4 sm:p-5">
        <h3 className="text-base font-semibold">Energy tariff</h3>
        <p className="mb-3 mt-0.5 text-sm text-text-muted">
          Price per kWh used for every estimated cost, here and in Reports energy exports. Also
          editable in Settings.
        </p>
        <EnergyTariffEditor
          tariff={tariff}
          canEdit={data.actor.canEditTariff}
          role={data.actor.role}
        />
      </Card>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm text-text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-sm text-text-muted">{sub}</p>
    </Card>
  );
}

function ChangeLine({ data }: { data: EnergyResponseDTO }) {
  const change = data.totals.changePercent;
  if (change === null) {
    return <>No previous-period consumption to compare</>;
  }
  const down = change < 0;
  const Icon = down ? TrendingDown : TrendingUp;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className={cn('size-3.5', down ? 'text-success' : 'text-warning')} />
      {Math.abs(change)}% {PREVIOUS_LABEL[data.range]}
    </span>
  );
}

function DailyBars({ data }: { data: EnergyResponseDTO }) {
  const max = Math.max(...data.days.map((d) => d.kwh), 0.001);
  const maxDate = data.days.find((d) => d.kwh === max)?.date;
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-base font-semibold">Daily consumption</h3>
      <p className="mt-0.5 text-sm text-text-muted">
        kWh per day ({data.tariff.timezone}){data.range === 'today' && ' — today so far'}
      </p>
      <div
        className="mt-5 flex h-52 items-end gap-1.5 sm:gap-2"
        role="img"
        aria-label={`Daily consumption: ${data.days
          .map((d) => `${d.label} ${d.date} ${formatKwh(d.kwh)} kilowatt-hours`)
          .join(', ')}`}
      >
        {data.days.map((day) => (
          <div
            key={day.date}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            title={`${day.label} ${day.date}${day.isToday ? ' (today, so far)' : ''}: ${formatKwh(day.kwh)} kWh · est. ${formatMoney(day.cost, data.tariff.currency)}${day.coveragePercent !== null ? ` · coverage ${day.coveragePercent}%` : ''}`}
          >
            <div
              className={cn(
                'w-full max-w-12 rounded-t-md transition-all',
                day.date === maxDate ? 'bg-accent' : 'bg-primary/45'
              )}
              style={{ height: `${Math.max(2, (day.kwh / max) * 100)}%` }}
            />
            <span
              className={cn(
                'text-[11px] tabular-nums',
                day.isToday ? 'font-semibold text-foreground' : 'text-text-muted'
              )}
            >
              {data.days.length > 7
                ? Number(day.date.slice(8)) % 5 === 1 || day.isToday
                  ? Number(day.date.slice(8))
                  : ''
                : day.label}
            </span>
          </div>
        ))}
      </div>
      {data.range === '30d' && (
        <p className="mt-1 text-[11px] text-text-muted">Day of month; today is the last bar.</p>
      )}
    </Card>
  );
}

function DeviceBreakdown({
  data,
  onOpenDevice,
}: {
  data: EnergyResponseDTO;
  onOpenDevice: (deviceId: string) => void;
}) {
  const max = Math.max(...data.devices.map((d) => d.kwh), 0.001);
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="text-base font-semibold">Per-device breakdown</h3>
      <p className="mt-0.5 text-sm text-text-muted">
        Biggest consumers first · estimated cost at{' '}
        {formatTariff(data.tariff.tariffPerKwh, data.tariff.currency)}
      </p>
      <ul className="mt-4 space-y-4">
        {data.devices.map((device) => (
          <li key={device.id}>
            <div className="flex items-baseline justify-between gap-3">
              <button
                type="button"
                onClick={() => onOpenDevice(device.id)}
                className="min-w-0 truncate text-left text-sm font-medium hover:text-accent hover:underline"
                title={`Open ${device.name}`}
              >
                {device.name}
              </button>
              <span className="shrink-0 text-sm tabular-nums text-text-muted">
                {formatKwh(device.kwh)} kWh · {formatMoney(device.cost, data.tariff.currency)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${Math.max(1.5, (device.kwh / max) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] tabular-nums text-text-muted">
              {device.sharePercent}% of total · avg {formatWatts(device.avgWatts)} · peak{' '}
              {formatWatts(device.peakWatts)}
              {device.liveWatts !== null &&
                (device.liveFresh
                  ? ` · now ${formatWatts(device.liveWatts)}`
                  : ` · last ${formatWatts(device.liveWatts)} ${timeAgo(device.liveAt)}`)}
              {device.coveragePercent !== null &&
                device.coveragePercent < 99.5 &&
                ` · coverage ${device.coveragePercent}%`}
              {device.locationName && ` · ${device.locationName}`}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-text-muted">
        Devices without power sensors are excluded — no invented numbers.
      </p>
    </Card>
  );
}
