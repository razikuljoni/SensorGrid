import Link from 'next/link';
import { Radio } from 'lucide-react';

export function LandingNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5 text-foreground">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-accent">
            <Radio className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">SensorGrid</span>
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
          <a
            href="#features"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            Features
          </a>
          <a
            href="#demo"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            Demo
          </a>
          <a
            href="#self-hosting"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            Docs
          </a>
          <a
            href="https://github.com/razikuljoni/SensorGrid"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-foreground"
          >
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/login"
            className="hidden rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated sm:inline-flex"
          >
            Sign In
          </Link>
          <Link
            href="/app?demo=true"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try live demo
          </Link>
        </div>
      </div>
    </header>
  );
}
