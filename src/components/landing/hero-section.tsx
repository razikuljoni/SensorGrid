import Link from 'next/link';
import { ArrowRight, Github } from 'lucide-react';
import { HeroLivePreview } from './hero-live-preview';

export function HeroSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14 pb-12 sm:px-6 md:pt-20 md:pb-16">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <span className="inline-flex items-center rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-xs text-accent">
          Self-hosted · No cloud · No account
        </span>

        <h1 className="mt-5 text-5xl font-black tracking-tight leading-[1.05] text-foreground sm:text-6xl md:text-7xl">
          Connect. Observe. Automate.
        </h1>

        <p className="mt-5 max-w-2xl text-base text-text-secondary sm:text-lg">
          Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for
          your sensors.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/app?demo=true"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <span>Try the live demo — no signup</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>

          <a
            href="https://github.com/razikuljoni/SensorGrid"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface"
          >
            <Github className="size-4" aria-hidden="true" />
            <span>View on GitHub</span>
          </a>
        </div>

        <p className="mt-3 text-xs text-text-muted">
          Simulated devices. Read-only, except the three tour actions. No account, no install.
        </p>
      </div>

      <HeroLivePreview />
    </section>
  );
}
