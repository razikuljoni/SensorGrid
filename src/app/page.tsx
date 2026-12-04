'use client';

import * as React from 'react';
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
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline-variant font-mono text-xs text-accent">v2.4</span>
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
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container border border-outline-variant font-mono text-xs text-accent">
              <span className="w-2 h-2 rounded-full bg-online" aria-hidden="true"></span>
              Self-hosted · Apache-2.0 · Local-first
            </span>

            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold text-on-surface tracking-tight leading-tight">
              Connect. Observe. Automate.
            </h1>

            <p className="font-body text-base md:text-lg text-on-surface-variant max-w-2xl">
              Self-hosted IoT device intelligence with realtime telemetry, automations and alerts.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Link href="/app?demo=true" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary text-on-primary border border-primary hover:bg-primary/90 transition-colors">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
                <span className="text-sm font-medium">Try the live demo — no signup</span>
              </Link>

              <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high transition-colors">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">code</span>
                <span className="text-sm font-medium">View on GitHub</span>
              </a>
            </div>
          </div>

          {/* Realistic Dashboard Preview Mock */}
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
              {/* Left mini stats */}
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
                <div className="bg-surface-container border border-outline-variant rounded-lg p-4">
                  <p className="text-xs font-medium text-on-surface-variant">Ambient Temp</p>
                  <p className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">27.6 °C</p>
                  <p className="font-mono text-xs text-on-surface-variant tabular-nums mt-1">66.8% RH</p>
                </div>
                <div className="bg-surface-container border border-outline-variant rounded-lg p-4">
                  <p className="text-xs font-medium text-on-surface-variant">Air Quality</p>
                  <p className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">721 ppm</p>
                  <p className="font-mono text-xs text-on-surface-variant tabular-nums mt-1">1,016 hPa</p>
                </div>
              </div>

              {/* Center mini chart */}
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
                  <polyline fill="none" stroke="#8B5CF6" strokeWidth="2" points="0,104 45,100 90,96 135,90 180,92 225,82 270,84 315,74 360,72 420,66"></polyline>
                </svg>
                <div className="flex items-center justify-between font-mono text-xs text-outline tabular-nums">
                  <span>05:00</span><span>05:15</span><span>05:30</span><span>05:45</span><span>Now</span>
                </div>
              </div>

              {/* Right mini device list */}
              <div className="lg:col-span-3 bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-on-surface-variant">Active Nodes</span>
                  <span className="font-mono text-xs text-critical tabular-nums">2 alarms</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant">
                  <span className="text-xs text-on-surface">Living Room ESP32</span>
                  <span className="font-mono text-xs text-online tabular-nums">24.2 °C</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant">
                  <span className="text-xs text-on-surface">Greenhouse Monitor</span>
                  <span className="font-mono text-xs text-critical tabular-nums">31.4 °C</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant">
                  <span className="text-xs text-on-surface">Server Room Gateway</span>
                  <span className="font-mono text-xs text-warning tabular-nums">1,140 ppm</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-xs text-on-surface">Kitchen Raspberry Pi</span>
                  <span className="font-mono text-xs text-online tabular-nums">62.1% RH</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-on-surface">Built for local hardware fleets</h2>
            <p className="text-sm text-on-surface-variant mt-1">Everything needed to ingest sensor streams, trigger rules, and monitor energy without external clouds.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-accent text-[22px]">monitoring</span>
              <h3 className="text-base font-semibold text-on-surface">Realtime telemetry</h3>
              <p className="text-xs text-on-surface-variant">Sub-second Server-Sent Events stream temperature, humidity, CO2, and power readings directly to your browser.</p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-secondary text-[22px]">account_tree</span>
              <h3 className="text-base font-semibold text-on-surface">Visual automation builder</h3>
              <p className="text-xs text-on-surface-variant">Compose threshold triggers, duration windows, and multi-target actions on an inspectable node graph.</p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-warning text-[22px]">notifications_active</span>
              <h3 className="text-base font-semibold text-on-surface">Smart alerts</h3>
              <p className="text-xs text-on-surface-variant">Deduplicated per device and metric type with quiet hours, snooze timers, and Telegram webhook dispatch.</p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-accent text-[22px]">deployed_code</span>
              <h3 className="text-base font-semibold text-on-surface">Digital twins</h3>
              <p className="text-xs text-on-surface-variant">Maintain a live desired-versus-reported state shadow for every ESP32 and Raspberry Pi node on your LAN.</p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-online text-[22px]">bolt</span>
              <h3 className="text-base font-semibold text-on-surface">Energy costs</h3>
              <p className="text-xs text-on-surface-variant">Track per-device kilowatt-hour consumption against local time-of-use tariffs with daily and monthly rollups.</p>
            </article>

            <article className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col gap-3 h-full">
              <span className="material-symbols-outlined text-info text-[22px]">shield_lock</span>
              <h3 className="text-base font-semibold text-on-surface">Local-first privacy</h3>
              <p className="text-xs text-on-surface-variant">Runs on your own Docker host or mini-PC with SQLite or PostgreSQL. Zero telemetry leaves your network.</p>
            </article>
          </div>
        </section>

        {/* How it works 3-step strip */}
        <section className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <h2 className="text-xl font-semibold text-on-surface mb-6">How it works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6 flex items-center gap-4">
              <span className="w-9 h-9 rounded bg-primary-container text-on-primary-container font-mono text-sm flex items-center justify-center shrink-0">1</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Connect devices</p>
                <p className="text-xs text-on-surface-variant mt-0.5">Flash ESP32 or point MQTT / HTTP agents to your local endpoint.</p>
              </div>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6 flex items-center gap-4">
              <span className="w-9 h-9 rounded bg-accent-container text-on-accent-container font-mono text-sm flex items-center justify-center shrink-0">2</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Watch live</p>
                <p className="text-xs text-on-surface-variant mt-0.5">Inspect tabular metrics, signal strength, and time-series charts.</p>
              </div>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded-xl p-6 flex items-center gap-4">
              <span className="w-9 h-9 rounded bg-secondary-container text-on-secondary-container font-mono text-sm flex items-center justify-center shrink-0">3</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Automate</p>
                <p className="text-xs text-on-surface-variant mt-0.5">Trigger fans, relays, scenes, and alerts locally in milliseconds.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Demo Scenario Picker Cards */}
        <section id="demo" className="max-w-7xl mx-auto px-6 py-12 border-t border-outline-variant">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-on-surface">Explore a simulated environment</h2>
            <p className="text-sm text-on-surface-variant mt-1">Launch any preset in the browser with simulated telemetry and interactive rules.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2 transition-colors">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-on-surface">Office — 8 sensors</h3>
                <span className="material-symbols-outlined text-accent text-[20px]">arrow_forward</span>
              </div>
              <p className="text-xs text-on-surface-variant">Multi-room climate, CO2, lux, and energy metering with 2 active alarms.</p>
              <span className="font-mono text-xs text-accent tabular-nums mt-1">27.6 °C · 721 ppm · 3.1 kWh</span>
            </Link>

            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2 transition-colors">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-on-surface">Greenhouse</h3>
                <span className="material-symbols-outlined text-accent text-[20px]">arrow_forward</span>
              </div>
              <p className="text-xs text-on-surface-variant">Soil moisture, canopy humidity, exhaust fan relays, and Telegram alerts.</p>
              <span className="font-mono text-xs text-warning tabular-nums mt-1">31.4 °C · 78.2% RH · Fan Auto</span>
            </Link>

            <Link href="/app?demo=true" className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-6 flex flex-col gap-2 transition-colors">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-on-surface">Server Room</h3>
                <span className="material-symbols-outlined text-accent text-[20px]">arrow_forward</span>
              </div>
              <p className="text-xs text-on-surface-variant">Rack intake thermistors, UPS load draw, and door contact telemetry.</p>
              <span className="font-mono text-xs text-online tabular-nums mt-1">21.8 °C · 440 W · Rack 01</span>
            </Link>
          </div>
        </section>

        {/* Architecture Strip & Privacy Note */}
        <section id="architecture" className="max-w-7xl mx-auto px-6 pb-16">
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <span className="text-xs font-medium text-on-surface-variant">Stack</span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-sm bg-surface-container border border-outline-variant font-mono text-xs text-on-surface">Next.js</span>
                <span className="px-3 py-1 rounded-sm bg-surface-container border border-outline-variant font-mono text-xs text-on-surface">Prisma</span>
                <span className="px-3 py-1 rounded-sm bg-surface-container border border-outline-variant font-mono text-xs text-accent">SSE</span>
                <span className="px-3 py-1 rounded-sm bg-secondary-container border border-secondary/30 font-mono text-xs text-on-secondary-container">ESP32</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-on-surface">
              <span className="material-symbols-outlined text-online text-[18px]" aria-hidden="true">verified_user</span>
              <span className="text-sm">No cloud, no account, data never leaves your network</span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="github" className="border-t border-outline-variant bg-surface-container-lowest">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-on-surface">SensorGrid</span>
            <span className="text-xs text-on-surface-variant">· Connect. Observe. Automate.</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="text-xs text-on-surface-variant hover:text-on-surface">Features</a>
            <a href="#demo" className="text-xs text-on-surface-variant hover:text-on-surface">Live Demo</a>
            <a href="#architecture" className="text-xs text-on-surface-variant hover:text-on-surface">Docs</a>
            <a href="https://github.com/razikuljoni/SensorGrid" target="_blank" rel="noreferrer" className="text-xs text-on-surface-variant hover:text-on-surface">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
