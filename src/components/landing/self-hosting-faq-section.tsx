import Link from 'next/link';
import { ArrowRight, ChevronDown, Lock, Server, Terminal } from 'lucide-react';

const STACK_ITEMS = ['Next.js', 'Prisma', 'SSE', 'ESP32'];

const FAQS = [
  {
    q: 'Do I need an account to try it?',
    a: 'No. The demo needs no account and no signup; signing in is only for your own self-hosted instance.',
  },
  {
    q: 'Is the demo using real hardware?',
    a: 'No. Demo devices are simulated; the banner inside the demo says so. Your own instance connects real devices.',
  },
  {
    q: 'What does it cost?',
    a: 'Nothing. Free and open source (MIT); there is no paid plan, no pricing page, and no trial.',
  },
  {
    q: 'Where does my data go?',
    a: 'Nowhere off your network. Self-hosted; no cloud, no account, and no third-party analytics or tracking calls in the product.',
  },
  {
    q: 'What devices work with it?',
    a: 'ESP32-class devices and any sensor that can report readings to your instance. The live demo simulates 8 devices in-process; confirm your preferred ingest transport (HTTP/MQTT) in the setup docs.',
  },
  {
    q: "Can I share a dashboard with someone who doesn't have an account?",
    a: 'Read-only shareable links are designed for account-free viewing (illustrated above).',
  },
];

export function SelfHostingFaqSection() {
  return (
    <>
      {/* Self-hosting + tech */}
      <section
        id="self-hosting"
        className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-wider text-accent">Self-hosting</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Runs on your network.
            </h2>

            <div className="mt-4 flex flex-wrap gap-2">
              {STACK_ITEMS.map((item) => (
                <span
                  key={item}
                  className="rounded-lg border border-border bg-surface-elevated px-3 py-1 font-mono text-xs font-medium text-foreground"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-5 space-y-2 text-sm text-text-secondary">
              <p className="flex items-center gap-2">
                <Lock className="size-4 shrink-0 text-accent" aria-hidden="true" />
                <span>No cloud, no account, data never leaves your network.</span>
              </p>
              <p className="flex items-center gap-2">
                <Server className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>Granular roles; organisation-scoped data.</span>
              </p>
            </div>

            <p className="mt-4 text-xs font-medium text-foreground">
              Free and open source — no pricing, no paid plan.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface-elevated p-5 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Terminal className="size-4 text-accent" aria-hidden="true" />
                Run it yourself
              </span>
              <a
                href="https://github.com/razikuljoni/SensorGrid#local-development"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs text-primary hover:underline"
              >
                README setup →
              </a>
            </div>
            <p className="mt-2 text-xs text-text-secondary">
              Requires Node.js, pnpm, and PostgreSQL (configured via <code className="font-mono">DATABASE_URL</code>).
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface p-3 font-mono text-xs leading-relaxed text-foreground">
              {`pnpm install\npnpm run db:push\npnpm run seed\npnpm run dev`}
            </pre>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16">
        <div className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">FAQ</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Common questions
          </h2>

          <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-surface-elevated">
            {FAQS.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-foreground">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl border-t border-border px-4 py-14 sm:px-6 md:py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-surface-elevated p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Try the live demo — no signup.
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Free and open source — no pricing, no paid plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/app?demo=true"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <span>Try the live demo</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a
              href="https://github.com/razikuljoni/SensorGrid#local-development"
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
            >
              or read the setup docs on GitHub.
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-foreground">SensorGrid</span>
            <span>·</span>
            <span>Free and open source</span>
            <span>·</span>
            <span>Built with Next.js</span>
            <span>·</span>
            <span>MIT License</span>
          </div>

          <nav className="flex flex-wrap items-center gap-5" aria-label="Footer">
            <a
              href="#self-hosting"
              className="transition-colors hover:text-foreground"
            >
              Docs
            </a>
            <a
              href="https://github.com/razikuljoni/SensorGrid"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-foreground"
            >
              GitHub
            </a>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
