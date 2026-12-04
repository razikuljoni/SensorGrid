'use client';

import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="bg-surface text-on-surface font-body min-h-screen flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-outline-variant bg-surface-container-lowest sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <a href="#top" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined text-[18px]">grid_view</span>
            </span>
            <span className="font-headline text-base font-semibold text-on-surface">SensorGrid</span>
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
            <a href="#features" className="font-label text-sm text-on-surface-variant hover:text-on-surface transition-colors">Features</a>
            <a href="#demo" className="font-label text-sm text-on-surface-variant hover:text-on-surface transition-colors">Demo</a>
            <a href="#architecture" className="font-label text-sm text-on-surface-variant hover:text-on-surface transition-colors">Docs</a>
            <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="font-label text-sm text-on-surface-variant hover:text-on-surface transition-colors">GitHub</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/login" className="px-4 py-2 rounded text-sm font-medium text-on-surface hover:bg-surface-container transition-colors">
              Sign In
            </Link>
            <Link href="/app?demo=true" className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary border border-primary hover:bg-primary/90 transition-colors">
              <span className="text-sm font-medium">Try live demo</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-12 md:pt-24 md:pb-16">
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-4">
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold text-on-surface tracking-tight leading-tight">
              Connect. Observe. Automate.
            </h1>

            <p className="font-body text-base md:text-lg text-on-surface-variant max-w-2xl">
              Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for your sensors.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link href="/app?demo=true" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary text-on-primary border border-primary hover:bg-primary/90 transition-colors">
                <span className="text-sm font-medium">Try the live demo — no signup</span>
              </Link>

              <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high transition-colors">
                <span className="text-sm font-medium">View on GitHub</span>
              </a>
            </div>
          </div>

          {/* Dashboard Preview Mock */}
          <div className="mt-12 bg-surface-container-low border border-outline-variant rounded-xl p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-outline-variant">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-critical" aria-hidden="true"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-warning" aria-hidden="true"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-online" aria-hidden="true"></span>
                <span className="ml-2 font-mono text-xs text-on-surface-variant">http://192.168.1.10:3000/dashboard</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-online-container text-on-online-container border border-online/30 font-mono text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-online" aria-hidden="true"></span>
                SSE stream active · 128ms
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4">
              <div className="lg:col-span-4 grid grid-cols-2 gap-3">
                <div className="bg-surface-container border border-outline-variant rounded-lg p-4">
                  <p className="text-xs font-medium text-on-surface-variant">Devices</p>
                  <p className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">8</p>
                  <p className="font-mono text-xs text-online tabular-nums mt-1">5 online</p>
                </div>
                <div className="bg-surface-container border border-outline-variant rounded-lg p-4">
                  <p className="text-xs font-medium text-on-surface-variant">Telemetry pts</p>
                  <p className="font-mono text-2xl font-semibold text-accent tabular-nums mt-1">19,225</p>
                  <p className="font-mono text-xs text-on-surface-variant tabular-nums mt-1">Last 24h</p>
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-on-surface">Live Telemetry Stream</span>
                  <span className="font-mono text-xs text-accent tabular-nums">CH1 Temp · CH2 CO2</span>
                </div>
                <svg viewBox="0 0 420 130" className="w-full h-32 mt-2" role="img" aria-label="Live telemetry preview chart">
                  <line x1="0" y1="30" x2="420" y2="30" stroke="#1E293B" strokeWidth="1"></line>
                  <line x1="0" y1="65" x2="420" y2="65" stroke="#1E293B" strokeWidth="1"></line>
                  <line x1="0" y1="100" x2="420" y2="100" stroke="#1E293B" strokeWidth="1"></line>
                  <polyline fill="none" stroke="#06B6D4" strokeWidth="2" points="0,88 45,84 90,78 135,80 180,68 225,62 270,55 315,59 360,48 420,42"></polyline>
                </svg>
              </div>

              <div className="lg:col-span-3 bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-on-surface-variant">Active Nodes</span>
                  <span className="font-mono text-xs text-critical tabular-nums">2 alarms</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant">
                  <span className="text-xs text-on-surface">Living Room ESP32</span>
                  <span className="font-mono text-xs text-online tabular-nums">24.2 °C</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-on-surface">Features</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Realtime telemetry</h3>
              <p className="text-xs text-on-surface-variant">Sub-second Server-Sent Events stream temperature, humidity, CO2, and power readings.</p>
            </article>
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Visual automation builder</h3>
              <p className="text-xs text-on-surface-variant">Compose threshold triggers, duration windows, and multi-target actions on a node graph.</p>
            </article>
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Smart alerts</h3>
              <p className="text-xs text-on-surface-variant">Deduplicated per device and metric type with quiet hours and webhook dispatch.</p>
            </article>
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Digital twins</h3>
              <p className="text-xs text-on-surface-variant">Maintain a live desired-versus-reported state shadow for every ESP32 and Raspberry Pi node.</p>
            </article>
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Energy costs</h3>
              <p className="text-xs text-on-surface-variant">Track per-device kilowatt-hour consumption against local time-of-use tariffs.</p>
            </article>
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold text-on-surface">Local-first privacy</h3>
              <p className="text-xs text-on-surface-variant">Runs on your own Docker host or mini-PC with SQLite or PostgreSQL. Zero cloud dependency.</p>
            </article>
          </div>
        </section>

        {/* How it works */}
        <section className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <h2 className="text-xl font-semibold text-on-surface mb-6">How it works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6">
              <p className="text-sm font-semibold text-on-surface">1. Connect devices</p>
              <p className="text-xs text-on-surface-variant mt-1">Flash ESP32 or point MQTT / HTTP agents to your local endpoint.</p>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6">
              <p className="text-sm font-semibold text-on-surface">2. Watch live</p>
              <p className="text-xs text-on-surface-variant mt-1">Inspect tabular metrics, signal strength, and time-series charts.</p>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6">
              <p className="text-sm font-semibold text-on-surface">3. Automate</p>
              <p className="text-xs text-on-surface-variant mt-1">Trigger fans, relays, scenes, and alerts locally in milliseconds.</p>
            </div>
          </div>
        </section>

        {/* Demo Scenario Picker */}
        <section id="demo" className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <h2 className="text-xl font-semibold text-on-surface mb-6">Demo scenarios</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-on-surface">Office — 8 sensors</h3>
              <p className="text-xs text-on-surface-variant">Multi-room climate, CO2, lux, and energy metering.</p>
            </Link>
            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-on-surface">Greenhouse</h3>
              <p className="text-xs text-on-surface-variant">Soil moisture, canopy humidity, exhaust fan relays.</p>
            </Link>
            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-on-surface">Server Room</h3>
              <p className="text-xs text-on-surface-variant">Rack intake thermistors, UPS load draw, door contact.</p>
            </Link>
          </div>
        </section>

        {/* Architecture & Privacy */}
        <section id="architecture" className="max-w-7xl mx-auto px-6 pb-16 border-t border-outline-variant pt-12">
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-on-surface-variant">Stack:</span>
              <span className="px-2.5 py-1 rounded bg-surface-container font-mono text-xs">Next.js</span>
              <span className="px-2.5 py-1 rounded bg-surface-container font-mono text-xs">Prisma</span>
              <span className="px-2.5 py-1 rounded bg-surface-container font-mono text-xs text-accent">SSE</span>
              <span className="px-2.5 py-1 rounded bg-surface-container font-mono text-xs">ESP32</span>
            </div>
            <p className="text-sm text-on-surface">No cloud, no account, data never leaves your network</p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="github" className="border-t border-outline-variant bg-surface-container-lowest py-6 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-on-surface-variant">
          <span>SensorGrid · Connect. Observe. Automate.</span>
          <div className="flex gap-6">
            <Link href="/app?demo=true" className="hover:text-on-surface">Live Demo</Link>
            <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="hover:text-on-surface">GitHub</a>
            <span>Built with Next.js</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
