import Link from 'next/link';
import { ArrowLeft, Radio } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-elevated text-accent">
        <Radio className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-mono text-xs uppercase tracking-wider text-text-muted">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-text-secondary">
        The route you requested does not exist on this SensorGrid instance.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to home
        </Link>
        <Link
          href="/app?demo=true"
          className="inline-flex items-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Open live demo
        </Link>
      </div>
    </main>
  );
}
