'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Activity, ArrowRight, Code, Shield, Zap } from 'lucide-react';

export default function LandingPage() {
  const [scenario, setScenario] = React.useState<'office' | 'greenhouse' | 'server'>('office');

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-primary">
            SG
          </div>
          <span className="font-bold tracking-tight">SensorGrid</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost" size="sm">Sign In</Button>
          </Link>
          <Link href="/app?demo=true">
            <Button size="sm" className="gap-1.5">
              Try Live Demo <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative px-6 py-20 md:py-32 flex flex-col items-center text-center max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card text-xs font-medium mb-6">
          <span className="size-2 rounded-full bg-success animate-pulse" />
          IoT Device Intelligence & Automation Platform
        </div>
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight max-w-3xl leading-[1.1]">
          Connect. Observe. Automate.
        </h1>
        <p className="mt-6 text-lg md:text-xl text-text-muted max-w-2xl leading-relaxed">
          A professional IoT platform for realtime device telemetry, visual rule workflows, alert lifecycles, and environment monitoring without cloud bloat.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link href="/app?demo=true">
            <Button size="lg" className="gap-2 px-6">
              Try the live demo — no signup <ArrowRight className="size-4" />
            </Button>
          </Link>
          <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer">
            <Button size="lg" variant="outline" className="gap-2 px-6">
              <Code className="size-4" /> View on GitHub
            </Button>
          </a>
        </div>
      </section>

      {/* Demo Scenario Picker */}
      <section className="px-6 py-12 bg-surface border-y border-border">
        <div className="max-w-5xl mx-auto flex flex-col items-center">
          <h2 className="text-xs uppercase tracking-wider font-mono text-text-muted mb-4">
            Select Demo Scenario
          </h2>
          <div className="flex gap-2 p-1 bg-background rounded-xl border border-border">
            {(['office', 'greenhouse', 'server'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScenario(s)}
                className={`px-4 py-2 rounded-lg text-xs font-medium capitalize transition-colors ${
                  scenario === s ? 'bg-primary text-primary-foreground shadow-xs' : 'text-text-muted hover:text-foreground'
                }`}
              >
                {s === 'office' && '🏢 Office Environment'}
                {s === 'greenhouse' && '🌿 Greenhouse Monitor'}
                {s === 'server' && '🖥️ Server Room Gateway'}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-text-muted">
            {scenario === 'office' && 'Monitoring 4 ESP32 environmental sensors across 2 floors with HVAC automation.'}
            {scenario === 'greenhouse' && 'Tracking humidity, soil moisture, temperature, and automated irrigation fans.'}
            {scenario === 'server' && 'High-frequency CPU temperature, power draw, and critical alert dispatching.'}
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section className="px-6 py-24 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Engineered for Reliability</h2>
          <p className="text-text-muted mt-2">Built with modern standards and zero bloat.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 flex flex-col gap-3">
            <div className="size-10 rounded-xl bg-accent/20 text-accent flex items-center justify-center">
              <Activity className="size-5" />
            </div>
            <h3 className="font-semibold">Realtime Telemetry</h3>
            <p className="text-sm text-text-muted">
              Server-Sent Events (SSE) live streaming with zero query storming and intelligent debounce.
            </p>
          </Card>
          <Card className="p-6 flex flex-col gap-3">
            <div className="size-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center">
              <Zap className="size-5" />
            </div>
            <h3 className="font-semibold">Visual Automations</h3>
            <p className="text-sm text-text-muted">
              React Flow rule builder connecting triggers, conditions, and multi-action scenes.
            </p>
          </Card>
          <Card className="p-6 flex flex-col gap-3">
            <div className="size-10 rounded-xl bg-success/20 text-success flex items-center justify-center">
              <Shield className="size-5" />
            </div>
            <h3 className="font-semibold">Local-First Security</h3>
            <p className="text-sm text-text-muted">
              RBAC roles, authenticated session cookies, and strict validation on every endpoint.
            </p>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-border bg-surface px-6 py-8 text-xs text-text-muted flex flex-col sm:flex-row items-center justify-between gap-4">
        <span>SensorGrid · Connect. Observe. Automate.</span>
        <span>Local-first IoT platform · MIT License</span>
      </footer>
    </div>
  );
}
