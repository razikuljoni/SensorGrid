'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Activity, ArrowRight, Code, Shield, Zap, Radio, Cpu, CheckCircle2, Server, Thermometer, Wifi } from 'lucide-react';

export default function LandingPage() {
  const [scenario, setScenario] = React.useState<'office' | 'greenhouse' | 'server'>('office');

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20 selection:text-primary">
      {/* Top Banner */}
      <div className="bg-primary/10 border-b border-primary/20 px-4 py-2 text-center text-xs font-medium text-primary flex items-center justify-center gap-2">
        <span className="size-2 rounded-full bg-primary animate-ping" />
        <span>Aether Grid Design System v1.0 active — Dark default, near-black #070B13, Electric Cyan accent.</span>
        <Link href="/app?demo=true" className="underline font-bold ml-1 hover:text-foreground">Explore Live →</Link>
      </div>

      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border/80 bg-background/90 backdrop-blur-md px-6 lg:px-12 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/40 flex items-center justify-center shadow-sm">
            <Radio className="size-4 text-primary animate-pulse" />
          </div>
          <div>
            <span className="font-bold tracking-tight text-base">SensorGrid</span>
            <span className="hidden sm:inline-block ml-2 text-[10px] font-mono text-text-muted bg-surface px-1.5 py-0.5 rounded border border-border">v2.4 Enterprise</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost" size="sm" className="font-medium text-text-secondary hover:text-foreground">Sign In</Button>
          </Link>
          <Link href="/app?demo=true">
            <Button size="sm" className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm font-medium">
              Try Live Demo <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative px-6 pt-24 pb-16 md:pt-36 md:pb-24 flex flex-col items-center text-center max-w-6xl mx-auto overflow-hidden">
        {/* Ambient Glow background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[600px] bg-primary/10 blur-[140px] rounded-full pointer-events-none -z-10" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-surface-elevated text-xs font-medium mb-8 shadow-xs">
          <span className="size-2 rounded-full bg-success animate-pulse" />
          <span className="font-mono text-text-secondary">REALTIME IOT PLATFORM · STITCH DESIGN CONFORMANT</span>
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight max-w-4xl leading-[1.05]">
          Connect. Observe. <span className="bg-gradient-to-r from-primary via-accent to-info bg-clip-text text-transparent">Automate.</span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-text-muted max-w-2xl leading-relaxed font-normal">
          A professional IoT device intelligence & automation platform built for high-frequency telemetry, zero query storming, and bulletproof reliability.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link href="/app?demo=true">
            <Button size="lg" className="gap-2 px-8 h-12 text-base font-semibold shadow-md bg-primary hover:bg-primary/90">
              Launch Live Demo — No Signup <ArrowRight className="size-4" />
            </Button>
          </Link>
          <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer">
            <Button size="lg" variant="outline" className="gap-2 px-8 h-12 text-base font-medium border-border hover:bg-surface-elevated">
              <Code className="size-4 text-text-secondary" /> View Repository
            </Button>
          </a>
        </div>

        {/* Live Preview Card mockup */}
        <div className="mt-16 w-full max-w-5xl rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-2xl relative">
          <div className="absolute top-3 left-4 flex items-center gap-2">
            <div className="size-3 rounded-full bg-danger/80" />
            <div className="size-3 rounded-full bg-warning/80" />
            <div className="size-3 rounded-full bg-success/80" />
            <span className="ml-2 text-xs font-mono text-text-muted">sensorgrid-hq — live dashboard preview</span>
          </div>
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
            <div className="p-4 rounded-xl bg-surface border border-border">
              <p className="text-xs text-text-muted">Total Devices</p>
              <p className="text-2xl font-bold font-mono mt-1">8</p>
              <p className="text-[10px] text-success mt-0.5">● 7 online, 1 degraded</p>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-border">
              <p className="text-xs text-text-muted">Active Alerts</p>
              <p className="text-2xl font-bold font-mono mt-1 text-warning">2</p>
              <p className="text-[10px] text-warning mt-0.5">Hysteresis guarded</p>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-border">
              <p className="text-xs text-text-muted">Automations Today</p>
              <p className="text-2xl font-bold font-mono mt-1 text-primary">142</p>
              <p className="text-[10px] text-text-muted mt-0.5">React Flow engine</p>
            </div>
            <div className="p-4 rounded-xl bg-surface border border-border">
              <p className="text-xs text-text-muted">Telemetry Rate</p>
              <p className="text-2xl font-bold font-mono mt-1 text-accent">0.2/s</p>
              <p className="text-[10px] text-success mt-0.5">Cached & throttled</p>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Scenario Picker */}
      <section className="px-6 py-16 bg-surface border-y border-border">
        <div className="max-w-4xl mx-auto flex flex-col items-center text-center">
          <span className="text-xs font-mono text-accent uppercase tracking-widest mb-2">Interactive Preview</span>
          <h2 className="text-2xl font-bold tracking-tight mb-6">Select Deployment Scenario</h2>
          <div className="inline-flex flex-wrap justify-center gap-2 p-1.5 bg-background rounded-2xl border border-border shadow-inner">
            {(['office', 'greenhouse', 'server'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScenario(s)}
                className={`px-5 py-2.5 rounded-xl text-xs font-semibold capitalize transition-all ${
                  scenario === s
                    ? 'bg-primary text-primary-foreground shadow-md scale-[1.02]'
                    : 'text-text-muted hover:text-foreground hover:bg-surface'
                }`}
              >
                {s === 'office' && '🏢 Office Environment'}
                {s === 'greenhouse' && '🌿 Greenhouse Monitor'}
                {s === 'server' && '🖥️ Server Room Gateway'}
              </button>
            ))}
          </div>
          <div className="mt-6 p-6 rounded-2xl bg-card border border-border max-w-xl w-full text-left shadow-sm">
            {scenario === 'office' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold flex items-center gap-2"><Thermometer className="size-4 text-primary" /> Living Room ESP32</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-success/10 text-success border border-success/30">ONLINE</span>
                </div>
                <p className="text-xs text-text-muted">Environment temperature 24.2 °C, humidity 62%, pressure 1013 hPa. HVAC auto-regulated via React Flow automation.</p>
              </div>
            )}
            {scenario === 'greenhouse' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold flex items-center gap-2"><Cpu className="size-4 text-accent" /> Greenhouse Monitor</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-success/10 text-success border border-success/30">ONLINE</span>
                </div>
                <p className="text-xs text-text-muted">Soil moisture 45%, ambient temp 31.5 °C. Triggers irrigation fan automation when temp &gt; 30 °C for 10 min.</p>
              </div>
            )}
            {scenario === 'server' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold flex items-center gap-2"><Server className="size-4 text-warning" /> Server Room Gateway</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-warning/10 text-warning border border-warning/30">WARNING</span>
                </div>
                <p className="text-xs text-text-muted">Rack temperature 78.4 °F (Critical threshold &gt; 75). Active alarm dispatched via Webhook + Telegram channel.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="px-6 py-28 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold tracking-tight">Built Without Compromise</h2>
          <p className="text-text-muted mt-2">Every component designed to adhere strictly to production engineering specs.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <Card className="p-8 flex flex-col gap-4 border-border/80 bg-card hover:border-primary/50 transition-colors shadow-sm">
            <div className="size-12 rounded-2xl bg-accent/20 text-accent flex items-center justify-center">
              <Activity className="size-6" />
            </div>
            <h3 className="text-lg font-bold">Server-Sent Events (SSE)</h3>
            <p className="text-sm text-text-muted leading-relaxed">
              Unified SSE transport with single connection per tab, debounced query invalidation, and 5s edge caching on dashboard endpoints.
            </p>
          </Card>
          <Card className="p-8 flex flex-col gap-4 border-border/80 bg-card hover:border-primary/50 transition-colors shadow-sm">
            <div className="size-12 rounded-2xl bg-primary/20 text-primary flex items-center justify-center">
              <Zap className="size-6" />
            </div>
            <h3 className="text-lg font-bold">Visual Workflow Engine</h3>
            <p className="text-sm text-text-muted leading-relaxed">
              React Flow canvas supporting trigger-condition-action graphs, scenes, scheduled cron triggers, and group targeting.
            </p>
          </Card>
          <Card className="p-8 flex flex-col gap-4 border-border/80 bg-card hover:border-primary/50 transition-colors shadow-sm">
            <div className="size-12 rounded-2xl bg-success/20 text-success flex items-center justify-center">
              <Shield className="size-6" />
            </div>
            <h3 className="text-lg font-bold">Hardened Security & RBAC</h3>
            <p className="text-sm text-text-muted leading-relaxed">
              Organization-scoped Prisma queries, strict Zod request validation, security headers, and granular role enforcement.
            </p>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-border bg-surface px-6 lg:px-12 py-10 text-xs text-text-muted flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Wifi className="size-4 text-success" />
          <span>SensorGrid · Connect. Observe. Automate.</span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="/login" className="hover:text-foreground">Sign In</Link>
          <Link href="/app?demo=true" className="hover:text-foreground">Live Demo</Link>
          <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="hover:text-foreground">GitHub</a>
          <span>MIT License</span>
        </div>
      </footer>
    </div>
  );
}
