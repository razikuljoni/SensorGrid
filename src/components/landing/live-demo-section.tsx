import Link from 'next/link';
import { ArrowRight, CheckCircle2, Cpu, Leaf, Server } from 'lucide-react';

const SCENARIOS = [
  {
    name: 'Office',
    icon: Cpu,
    devices: 'Living Room ESP32 · Office Power Strip',
    sensors: ['temperature', 'humidity', 'pressure', 'light', 'power'],
  },
  {
    name: 'Greenhouse',
    icon: Leaf,
    devices: 'Greenhouse Monitor',
    sensors: ['temperature', 'humidity', 'light', 'soil moisture'],
  },
  {
    name: 'Server Room',
    icon: Server,
    devices: 'Server Room Gateway',
    sensors: ['temperature', 'humidity', 'voltage'],
  },
];

const TOUR_STEPS = [
  '1. Trigger an alert',
  '2. Acknowledge it',
  '3. Run a scene',
];

export function LiveDemoSection() {
  return (
    <section
      id="demo"
      className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-accent">Live demo</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Try it now. No account.
          </h2>
        </div>
        <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
          Live demo data
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {SCENARIOS.map((scenario) => {
          const Icon = scenario.icon;
          return (
            <Link
              key={scenario.name}
              href="/app?demo=true"
              className="group flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5 transition-colors hover:border-primary"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                    <Icon className="size-4 text-accent" aria-hidden="true" />
                    {scenario.name}
                  </span>
                  <ArrowRight
                    className="size-4 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>

                <p className="mt-2 font-mono text-xs text-text-secondary">{scenario.devices}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {scenario.sensors.map((sensor) => (
                    <span
                      key={sensor}
                      className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-text-muted"
                    >
                      {sensor}
                    </span>
                  ))}
                </div>
              </div>

              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                Open demo <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Tour Preview */}
      <div className="mt-6 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">
              The demo walks you through these three steps — nothing you do affects real hardware.
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Simulated devices. Read-only, except the three tour actions. Reset any time.
            </p>
          </div>

          <ol className="flex flex-wrap items-center gap-2">
            {TOUR_STEPS.map((step, i) => (
              <li
                key={step}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 font-mono text-xs text-foreground"
              >
                <CheckCircle2 className="size-3.5 text-accent" aria-hidden="true" />
                <span>{step}</span>
                {i < TOUR_STEPS.length - 1 && (
                  <span className="ml-1 text-text-muted" aria-hidden="true">
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
