'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, MapPin, WifiOff } from 'lucide-react';
import { DeviceOrb } from '@/components/aether/device-orb';
import { TelemetryTile } from '@/components/aether/telemetry-tile';
import { DeviceStatusBadge } from '@/components/aether/status-badge';
import { Sparkline } from '@/components/charts/sparkline';
import type { DeviceDTO, DeviceStatus, ServerSocketEvent } from '@/lib/types';

interface PreviewDevice {
  id: string;
  name: string;
  location: string;
  status: DeviceStatus;
  battery: number | null;
  signal: number | null;
  metrics: { key: string; label: string; value: number | null; unit: string }[];
  sparkline: number[];
  alertMessage?: string;
}

const FALLBACK_DEVICES: PreviewDevice[] = [
  {
    id: 'dev-living-esp32',
    name: 'Living Room ESP32',
    location: 'Ground Floor · Living Room',
    status: 'ONLINE',
    battery: 88,
    signal: -52,
    metrics: [
      { key: 'temperature', label: 'Temperature', value: null, unit: '°C' },
      { key: 'humidity', label: 'Humidity', value: null, unit: '%' },
    ],
    sparkline: [23.8, 24.0, 24.1, 24.2, 24.1, 24.2],
  },
  {
    id: 'dev-greenhouse-esp',
    name: 'Greenhouse Monitor',
    location: 'SensorGrid HQ · Greenhouse',
    status: 'ONLINE',
    battery: 76,
    signal: -64,
    metrics: [
      { key: 'temperature', label: 'Temperature', value: null, unit: '°C' },
      { key: 'soil', label: 'Soil Moisture', value: null, unit: '%' },
    ],
    sparkline: [28.4, 28.9, 29.1, 29.0, 29.3, 29.5],
  },
  {
    id: 'dev-server-gateway',
    name: 'Server Room Gateway',
    location: 'Ground Floor · Server Room',
    status: 'CRITICAL',
    battery: null,
    signal: -41,
    metrics: [
      { key: 'temperature', label: 'Temperature', value: null, unit: '°C' },
      { key: 'voltage', label: 'Voltage', value: null, unit: 'V' },
    ],
    sparkline: [61.2, 63.0, 64.8, 66.1, 67.0, 67.4],
    alertMessage: 'Critical Server Temp (> 60 °C)',
  },
];

const TARGET_IDS = new Set(FALLBACK_DEVICES.map((d) => d.id));

const CALLOUTS = [
  {
    num: '①',
    text: 'Device list — every sensor device in this location, with its live status.',
  },
  {
    num: '②',
    text: 'Latest reading — the most recent temperature, updated as it arrives.',
  },
  {
    num: '③',
    text: 'Active alert — this device crossed its threshold; acknowledge it here.',
  },
];

function mapApiDevices(apiDevices: DeviceDTO[]): PreviewDevice[] {
  return FALLBACK_DEVICES.map((fallback) => {
    const match = apiDevices.find((d) => d.id === fallback.id || d.name === fallback.name);
    if (!match) return fallback;
    const reported = (match.twin?.reported ?? {}) as Record<string, unknown>;
    return {
      ...fallback,
      id: match.id,
      status: match.status,
      battery: match.battery,
      signal: match.signal,
      metrics: fallback.metrics.map((m) => {
        const raw = reported[m.key];
        return {
          ...m,
          value: typeof raw === 'number' && !Number.isNaN(raw) ? raw : null,
        };
      }),
    };
  });
}

export function HeroLivePreview() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(false);
  const [devices, setDevices] = React.useState<PreviewDevice[]>(FALLBACK_DEVICES);
  const [sseState, setSseState] = React.useState<'idle' | 'live' | 'unavailable'>('idle');
  const [hasLiveValues, setHasLiveValues] = React.useState(false);

  // Observe hero preview visibility so SSE connects only while in view.
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Single SSE connection while in view + one initial fetch on connect/reconnect.
  React.useEffect(() => {
    if (!inView) return;

    let active = true;
    let es: EventSource | null = null;
    let hasFetchedInitial = false;

    async function fetchInitialSnapshot() {
      if (hasFetchedInitial) return;
      hasFetchedInitial = true;
      try {
        const res = await fetch('/api/dashboard', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { devices?: DeviceDTO[] };
        if (active && Array.isArray(json.devices) && json.devices.length > 0) {
          setDevices(mapApiDevices(json.devices));
          setHasLiveValues(true);
        }
      } catch {
        if (active) setSseState('unavailable');
      }
    }

    function connect() {
      es = new EventSource('/api/realtime');

      es.onopen = () => {
        if (!active) return;
        setSseState('live');
        void fetchInitialSnapshot();
      };

      es.onmessage = (ev) => {
        if (!active) return;
        try {
          const event = JSON.parse(ev.data) as ServerSocketEvent;
          if (event.type === 'device.telemetry' && TARGET_IDS.has(event.deviceId)) {
            setHasLiveValues(true);
            setDevices((prev) =>
              prev.map((d) => {
                if (d.id !== event.deviceId) return d;
                const nextSpark =
                  event.sensorKey === 'temperature'
                    ? [...d.sparkline.slice(-11), event.value]
                    : d.sparkline;
                return {
                  ...d,
                  metrics: d.metrics.map((m) =>
                    m.key === event.sensorKey ? { ...m, value: event.value } : m
                  ),
                  sparkline: nextSpark,
                };
              })
            );
          } else if (event.type === 'device.state' && TARGET_IDS.has(event.deviceId)) {
            setDevices((prev) =>
              prev.map((d) =>
                d.id === event.deviceId
                  ? { ...d, status: event.status, battery: event.battery, signal: event.signal }
                  : d
              )
            );
          }
        } catch {
          // Ignore non-JSON heartbeat/malformed frames
        }
      };

      es.onerror = () => {
        if (!active) return;
        setSseState('unavailable');
        if (es) {
          es.close();
          es = null;
        }
      };
    }

    connect();

    return () => {
      active = false;
      if (es) {
        es.close();
        es = null;
      }
    };
  }, [inView]);

  const isUnavailable = sseState === 'unavailable' && !hasLiveValues;

  return (
    <div ref={containerRef} className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Annotated Live Dashboard Preview */}
      <div
        data-hero-preview
        className="rounded-2xl border border-border bg-surface-elevated p-4 sm:p-6 lg:col-span-9"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs text-text-secondary">
              /app?demo=true
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
              {isUnavailable ? 'Sample data' : 'Live demo data'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isUnavailable ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 font-mono text-xs text-warning">
                <WifiOff className="size-3" aria-hidden="true" />
                Live preview unavailable —{' '}
                <Link href="/app?demo=true" className="underline underline-offset-2">
                  open the demo
                </Link>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 font-mono text-xs text-success">
                <span
                  className="size-1.5 rounded-full bg-success"
                  style={{ boxShadow: '0 0 8px currentColor' }}
                  aria-hidden="true"
                />
                {sseState === 'live' ? 'SSE connected' : 'Connecting stream'}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {devices.map((device, index) => (
            <div
              key={device.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <DeviceOrb
                      status={device.status}
                      battery={device.battery}
                      signal={device.signal}
                      size={44}
                      active={device.status === 'ONLINE' || device.status === 'CRITICAL'}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{device.name}</p>
                      <p className="flex items-center gap-1 truncate text-[11px] text-text-secondary">
                        <MapPin className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{device.location}</span>
                      </p>
                    </div>
                  </div>
                  <span
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-[11px] font-semibold text-accent"
                    aria-hidden="true"
                  >
                    {index === 0 ? '①' : index === 1 ? '②' : '③'}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <DeviceStatusBadge status={device.status} />
                  {device.signal !== null && (
                    <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                      {device.signal} dBm
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {device.metrics.map((metric) =>
                  metric.value !== null ? (
                    <TelemetryTile
                      key={metric.key}
                      sensorKey={metric.key}
                      label={metric.label}
                      value={metric.value}
                      unit={metric.unit}
                      compact
                    />
                  ) : (
                    <div
                      key={metric.key}
                      className="rounded-xl border border-border bg-surface p-2"
                    >
                      <p className="text-[10px] font-medium text-text-muted">{metric.label}</p>
                      <p className="mt-1 font-mono text-xs font-medium text-text-secondary">
                        Live in the demo
                      </p>
                    </div>
                  )
                )}
              </div>

              <div className="h-8 w-full">
                <Sparkline
                  data={device.sparkline}
                  accent={device.status === 'CRITICAL' ? 'danger' : 'accent'}
                />
              </div>

              {device.alertMessage && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-xs text-danger">
                  <span className="flex items-center gap-1.5 truncate font-medium">
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{device.alertMessage}</span>
                  </span>
                  <Link
                    href="/app?demo=true"
                    className="shrink-0 font-mono text-[11px] underline underline-offset-2"
                  >
                    Ack
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Numbered Callouts */}
      <ol className="flex flex-col gap-3 lg:col-span-3" aria-label="Preview annotations">
        {CALLOUTS.map((item) => (
          <li
            key={item.num}
            data-hero-callout
            className="rounded-xl border border-border bg-surface-elevated p-4"
          >
            <div className="flex items-start gap-2.5">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs font-semibold text-accent">
                {item.num}
              </span>
              <p className="text-sm leading-relaxed text-text-secondary">{item.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
