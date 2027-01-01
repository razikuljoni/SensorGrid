import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  GitBranch,
  Link2,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';

const ALERT_STEPS = [
  {
    step: '1. Fired',
    badge: 'CRITICAL',
    badgeClass: 'border-danger/30 bg-danger/10 text-danger',
    device: 'Server Room Gateway',
    detail: '67.4 °C > 60.0 °C threshold',
    callout: 'Rule triggers after debounce window expires.',
  },
  {
    step: '2. Acknowledged',
    badge: 'ACKNOWLEDGED',
    badgeClass: 'border-warning/30 bg-warning/10 text-warning',
    device: 'Server Room Gateway',
    detail: 'Ack by SensorGrid Operator',
    callout: 'Operator claims incident; cooldown suppresses repeats.',
  },
  {
    step: '3. Resolved',
    badge: 'RESOLVED',
    badgeClass: 'border-success/30 bg-success/10 text-success',
    device: 'Server Room Gateway',
    detail: '54.2 °C within hysteresis',
    callout: 'Clears automatically once reading drops below hysteresis.',
  },
];

const SCENES = ['Morning', 'Away', 'Movie', 'Bedtime'];

const ENERGY_BARS = [38, 52, 46, 68, 61, 74, 58];

export function FeaturePreviewsSection() {
  return (
    <section
      id="features"
      className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16"
    >
      <div>
        <p className="font-mono text-xs uppercase tracking-wider text-accent">Features</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Built for real sensor fleets
        </h2>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Alerts — Big cell */}
        <article
          data-feature-card
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-6 lg:col-span-6"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                <AlertTriangle className="size-4 text-danger" aria-hidden="true" />
                Alerts
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                Sample data
              </span>
            </div>

            <p className="mt-2 text-sm text-text-secondary">
              Threshold, offline, and battery rules with hysteresis, debounce, cooldowns, and quiet
              hours.
            </p>

            {/* 3-step alert lifecycle */}
            <div className="mt-5 space-y-2.5">
              {ALERT_STEPS.map((item) => (
                <div
                  key={item.step}
                  data-alert-step
                  className="rounded-xl border border-border bg-surface p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {item.step} · {item.device}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-text-muted tabular-nums">
                    {item.detail}
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">{item.callout}</p>
                </div>
              ))}
            </div>
          </div>

          <Link
            href="/app?demo=true"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Trigger one yourself in the demo <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </article>

        {/* Automations — Big cell */}
        <article
          data-feature-card
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-6 lg:col-span-6"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                <GitBranch className="size-4 text-accent" aria-hidden="true" />
                Automations
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                Sample data
              </span>
            </div>

            <p className="mt-2 text-sm text-text-secondary">
              Trigger-condition-action graphs on a canvas, with scenes, schedules, and group
              targeting.
            </p>

            {/* Static rule graph */}
            <div className="mt-5 rounded-xl border border-border bg-surface p-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-center">
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="font-mono text-[10px] uppercase text-accent">Trigger</p>
                  <p className="mt-1 text-xs font-medium text-foreground">Greenhouse Monitor</p>
                  <p className="font-mono text-[11px] text-text-secondary">temperature</p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="font-mono text-[10px] uppercase text-warning">Condition</p>
                  <p className="mt-1 font-mono text-xs font-medium text-foreground tabular-nums">
                    &gt; 30 °C for 10m
                  </p>
                  <p className="font-mono text-[11px] text-text-secondary">debounce active</p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <p className="font-mono text-[10px] uppercase text-success">Action</p>
                  <p className="mt-1 text-xs font-medium text-foreground">Irrigation fan ON</p>
                  <p className="font-mono text-[11px] text-text-secondary">send_command</p>
                </div>
              </div>

              <p className="mt-3 text-xs text-text-secondary">
                When Greenhouse Monitor temperature stays above 30 °C for 10 minutes → turn the
                irrigation fan on.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                <span className="mr-1 font-mono text-[11px] text-text-muted">Scenes:</span>
                {SCENES.map((scene) => (
                  <span
                    key={scene}
                    className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-foreground"
                  >
                    {scene}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <Link
            href="/app?demo=true"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Run a scene in the demo <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </article>

        {/* Energy costs — Small card */}
        <article
          data-feature-card
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5 lg:col-span-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                <Zap className="size-4 text-warning" aria-hidden="true" />
                Energy costs
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                Sample data
              </span>
            </div>

            <p className="mt-2 text-sm text-text-secondary">
              kWh × tariff, per device and per day, with time-of-use rates.
            </p>

            {/* Static SVG mini bar chart */}
            <div className="mt-4 rounded-xl border border-border bg-surface p-3">
              <svg
                viewBox="0 0 210 56"
                className="h-14 w-full"
                role="img"
                aria-label="Sample 7-day energy usage bar chart"
              >
                {ENERGY_BARS.map((val, i) => {
                  const h = Math.round((val / 80) * 44);
                  return (
                    <rect
                      key={i}
                      x={i * 30 + 6}
                      y={50 - h}
                      width={18}
                      height={h}
                      rx={3}
                      fill="var(--chart-2)"
                      opacity={i === ENERGY_BARS.length - 1 ? 1 : 0.65}
                    />
                  );
                })}
              </svg>
              <p className="mt-2 font-mono text-xs text-foreground tabular-nums">
                Office Power Strip (142.3 W) — [X] kWh today × ৳[tariff] = ৳[cost]
              </p>
              <p className="mt-1 text-[11px] text-text-muted">
                Placeholder tariff — configure your local rate per kWh in your instance.
              </p>
            </div>
          </div>
        </article>

        {/* Digital twins — Small card */}
        <article
          data-feature-card
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5 lg:col-span-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                <Sliders className="size-4 text-accent" aria-hidden="true" />
                Digital twins
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                Illustration
              </span>
            </div>

            <p className="mt-2 text-sm text-text-secondary">
              Desired vs reported state per device, with command history and acknowledgement.
            </p>

            <div className="mt-4 rounded-xl border border-border bg-surface p-3 font-mono text-xs">
              <p className="text-[11px] text-text-muted">Living Room Presence</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-border bg-surface-elevated p-2">
                  <p className="text-[10px] uppercase text-text-secondary">Desired</p>
                  <p className="mt-1 text-foreground">armed: true</p>
                  <p className="text-text-secondary tabular-nums">cooldown: 300s</p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-2">
                  <p className="text-[10px] uppercase text-text-secondary">Reported</p>
                  <p className="mt-1 text-success">armed: true</p>
                  <p className="text-text-secondary tabular-nums">cooldown: 300s</p>
                </div>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-text-muted">
                <CheckCircle2 className="size-3 text-success" aria-hidden="true" />
                Command acknowledged by device twin
              </p>
            </div>
          </div>
        </article>

        {/* Shareable links — Small card */}
        <article
          data-feature-card
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5 lg:col-span-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-semibold text-foreground">
                <Link2 className="size-4 text-primary" aria-hidden="true" />
                Shareable links
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                Illustration
              </span>
            </div>

            <p className="mt-2 text-sm text-text-secondary">
              Generate read-only dashboard links for teammates or stakeholders without creating an
              account.
            </p>

            <div className="mt-4 rounded-xl border border-border bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                  <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
                  Read-only view
                </span>
                <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-text-secondary">
                  Illustration
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5">
                <span className="truncate font-mono text-xs text-text-secondary">
                  /app?share=readonly-demo
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-mono text-[10px] text-foreground"
                  aria-hidden="true"
                >
                  <Copy className="size-3" />
                  Copy
                </span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
