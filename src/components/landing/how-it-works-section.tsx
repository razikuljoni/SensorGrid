import { Activity, Cpu, GitBranch } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    icon: Cpu,
    title: 'Connect devices',
    body: 'Register a device; each one gets a digital twin and a credential.',
    example: 'Living Room ESP32 → dev-living-esp32',
  },
  {
    num: '02',
    icon: Activity,
    title: 'Watch live',
    body: 'Telemetry streams over SSE; readings, status, and alerts as they happen.',
    example: 'Single /api/realtime SSE stream per tab',
  },
  {
    num: '03',
    icon: GitBranch,
    title: 'Automate',
    body: 'Rules and scenes act on readings: fans, lights, notifications, on a schedule or on demand.',
    example:
      'When Greenhouse Monitor temperature stays above 30 °C for 10 minutes → turn the irrigation fan on.',
  },
];

export function HowItWorksSection() {
  return (
    <section className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16">
      <div>
        <p className="font-mono text-xs uppercase tracking-wider text-accent">How it works</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Connect → Observe → Automate.
        </h2>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              data-how-step
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface-elevated p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-accent">{step.num}</span>
                  <Icon className="size-4 text-text-muted" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{step.body}</p>
              </div>

              <p className="mt-4 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs text-text-muted">
                {step.example}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
