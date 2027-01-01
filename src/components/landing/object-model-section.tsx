import { Activity, ArrowRight, Cpu, Gauge, MapPin } from 'lucide-react';

const MODEL_COLUMNS = [
  {
    step: 'Device',
    icon: Cpu,
    title: 'Living Room ESP32',
    subtitle: 'Physical hardware or gateway with its own credential and twin state.',
    items: ['ESP32 · Ground Floor', 'Status: ONLINE', 'Twin v14'],
  },
  {
    step: 'Sensors',
    icon: Gauge,
    title: '4 channels',
    subtitle: 'Each device exposes typed telemetry channels with units and bounds.',
    items: ['temperature (°C)', 'humidity (%)', 'pressure (hPa)', 'light (lux)'],
  },
  {
    step: 'Readings',
    icon: Activity,
    title: 'Time-series points',
    subtitle: 'Streamed over SSE and evaluated by alert rules and automations.',
    items: ['27.6 °C', '66.8 %', '1013.2 hPa', '420 lux'],
  },
];

export function ObjectModelSection() {
  return (
    <section className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-accent">Object model</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            A device. Its sensors. Their readings.
          </h2>
        </div>
        <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
          Sample data
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {MODEL_COLUMNS.map((col, idx) => {
          const Icon = col.icon;
          return (
            <div
              key={col.step}
              className="relative flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                    <Icon className="size-4" aria-hidden="true" />
                    {col.step}
                  </span>
                  {idx < MODEL_COLUMNS.length - 1 && (
                    <ArrowRight
                      className="hidden size-4 text-text-muted md:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-foreground">{col.title}</h3>
                <p className="mt-1 text-sm text-text-secondary">{col.subtitle}</p>
              </div>

              <ul className="mt-4 flex flex-wrap gap-2">
                {col.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground tabular-nums"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-secondary">
        <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
        <span className="font-medium text-foreground">Locations:</span>
        <span className="font-mono">
          Site → Floor → Room (SensorGrid HQ → Ground Floor → Living Room)
        </span>
      </div>
    </section>
  );
}
