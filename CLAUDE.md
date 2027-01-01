# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SensorGrid — IoT Device Intelligence & Automation Platform (Next.js App Router, React 19, Tailwind CSS 4, Prisma, shadcn-style UI components). Monorepo layout is flat: Next.js app in `src/`, Prisma schema in `prisma/`, scripts in `scripts/`.

## Commands

- `pnpm install` — install dependencies (lockfile: `pnpm-lock.yaml`).
- `pnpm run dev` — Next.js dev server on port 3000.
- `pnpm run build` — production build (standalone output; also copies `.next/static` and `public` into `.next/standalone`).
- `pnpm run start` — start production server (port 3000).
- `pnpm run lint` — ESLint.
- `pnpm run typecheck` — `tsc --noEmit`.
- `pnpm run format` / `pnpm run format:check` — Prettier.
- `pnpm run db:push` / `pnpm run db:generate` / `pnpm run db:migrate` / `pnpm run db:reset` — Prisma.
- `pnpm run seed` (or `pnpm run db:seed`) — seed demo data via `tsx scripts/seed.ts`.
- `pnpm run changelog` — auto-changelog.
- `pnpm run test` — vitest unit tests (`src/lib/*.test.ts`: twin, roles, developer, reports, floorplan, energy, scenes, engine).

CI: `.github/workflows/ci.yml` (lint/typecheck/build) and `security.yml` (`pnpm audit --audit-level high`).

## Architecture

- `src/app/` — Next.js App Router. Landing at `src/app/page.tsx`, dashboard SPA at `src/app/app/page.tsx` (view switcher; deep links `?view=<key>`, `?device=<id>&tab=twin`), plus `login`, `invite/[token]`, `privacy`, `terms`. API routes under `src/app/api/*` (alerts, analytics, audit, auth, automations, dashboard, developer, devices, energy, floorplan, invitations, locations, notifications, org, realtime, reports, scenes, telemetry).
- `src/app/layout.tsx` — root layout: Geist fonts, ThemeProvider (next-themes), Providers (Radix + QueryClient + Toaster).
- `prisma/schema.prisma` — PostgreSQL via `DATABASE_URL`. Models: Organization (incl. energy tariff/currency/timezone), User, OrganizationMember, Invitation, Location, Device (incl. floorplanX/Y pins), DeviceCredential, DeviceTwin, Sensor, Telemetry, TelemetryAggregate, Command, Automation, AutomationExecution, AlertRule, AlertEvent, Notification, AuditLog, RealtimeEvent, ApiKey, Webhook, WebhookDelivery, ReportConfig, ReportExport, Scene, SceneAction. `prisma/migrations/` are incremental only (no baseline): fresh DB via `db:push`, existing DB via `prisma migrate deploy`.
- `src/lib/db.ts` — shared PrismaClient singleton (dev hot-reload safe).
- `src/lib/api.ts` — DTO mappers (Prisma row → wire DTO) + `ok`/`error` response helpers + org context helpers.
- `src/lib/engine.ts` — serverless-compatible engine: telemetry tick, device health tick, automation evaluation, alert checks, command execution. Runs every ~4s (`runEngineTickIfNeeded`), pushes ServerSocketEvents to the RealtimeEvent outbox for SSE streaming.
- `src/lib/hooks.ts` — client hooks (`useDashboard`, `useDevices`, `useDevice`, `useAutomations`, `useAlerts`, etc.) wrapping fetch against API routes. `'use client'`.
- `src/lib/realtime.ts` — client hook `useRealtimeSocket` connecting to `/api/realtime` via EventSource.
- `src/lib/status.tsx` — display metadata (device status/health, alert severity/status, command status, telemetry quality) plus formatting helpers.
- `src/lib/types.ts` — shared TypeScript types.
- `src/lib/store.ts` — client state store (zustand).
- `src/components/ui/` — shadcn-style primitives (Radix-based).
- `src/components/` — domain components: `shell/` (header, sidebar, footer, command palette, notifications panel), `views/` (dashboard, devices, device detail + twin tab, telemetry, analytics, floorplan, energy, automations, scenes, alerts, command console, reports, developer, members, notifications, activity, settings, about), `landing/` (only `landing-redesign.tsx` is live; real screenshots in `public/screens/`), `charts/`, `aether/`.
- API routes call Prisma directly and reuse DTO mappers from `src/lib/api.ts`; server code is not marked `'use client'`.

## Notes

- Environment vars (`.env.example`): `DATABASE_URL` (required, PostgreSQL), `CRON_SECRET` (required for `/api/reports/cron` + `/api/scenes/cron`; unset → 503, schedules never run; `vercel.json` schedules both), `ENERGY_RATE_PER_KWH` (tariff fallback), `SENSORGRID_ALLOW_PRIVATE_WEBHOOKS=1` (local dev only, disables webhook SSRF guard).
- README.md covers features/setup/env/deploy; per-screen guides live in `docs/` (index: `docs/README.md` — device-twin, members-roles, developer-api, reports, floorplan, energy, scenes). Keep README/docs/landing claims in sync with the screens; demo data is always labelled demo.
- Auth is still the single seeded demo workspace (`src/lib/actor.ts` resolves the demo operator; no real session yet) but role checks run against DB membership. Seed (`scripts/seed.ts`) rewrites the demo workspace — never reseed data that matters; a UI-saved tariff survives.
- No Cursor rules, Copilot instructions, or GEMINI.md found in repo. Global skill configs live in `.agents/skills/` (shadcn, tailwind, next-best-practices, etc.).
