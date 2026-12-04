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

There are no test runner scripts defined in `package.json` (testing strategy is manual browser verification per README; CI runs install → `db:generate` → lint → typecheck → build).

CI: `.github/workflows/ci.yml` (lint/typecheck/build) and `security.yml` (`pnpm audit --audit-level high`).

## Architecture

- `src/app/` — Next.js App Router. Only `src/app/page.tsx` is the client page; API routes under `src/app/api/*` (alerts, analytics, audit, auth, automations, dashboard, devices, locations, notifications, org, realtime, telemetry). No route-specific `layout.tsx` files.
- `src/app/layout.tsx` — root layout: Geist fonts, ThemeProvider (next-themes), Providers (Radix + QueryClient + Toaster).
- `prisma/schema.prisma` — models: Organization, User, OrganizationMember, Invitation, Location, Device, DeviceCredential, DeviceTwin, Sensor, Telemetry, TelemetryAggregate, Command, Automation, AutomationExecution, AlertRule, AlertEvent, Notification, AuditLog, RealtimeEvent. `DATABASE_URL` from `.env` is SQLite: `file:../db/custom.db`.
- `src/lib/db.ts` — shared PrismaClient singleton (dev hot-reload safe).
- `src/lib/api.ts` — DTO mappers (Prisma row → wire DTO) + `ok`/`error` response helpers + org context helpers.
- `src/lib/engine.ts` — serverless-compatible engine: telemetry tick, device health tick, automation evaluation, alert checks, command execution. Runs every ~4s (`runEngineTickIfNeeded`), pushes ServerSocketEvents to the RealtimeEvent outbox for SSE streaming.
- `src/lib/hooks.ts` — client hooks (`useDashboard`, `useDevices`, `useDevice`, `useAutomations`, `useAlerts`, etc.) wrapping fetch against API routes. `'use client'`.
- `src/lib/realtime.ts` — client hook `useRealtimeSocket` connecting to `/api/realtime` via EventSource.
- `src/lib/status.tsx` — display metadata (device status/health, alert severity/status, command status, telemetry quality) plus formatting helpers.
- `src/lib/types.ts` — shared TypeScript types.
- `src/lib/store.ts` — client state store (zustand).
- `src/components/ui/` — shadcn-style primitives (Radix-based).
- `src/components/` — domain components: `shell/` (header, sidebar, footer, command palette, notifications panel), `views/` (dashboard, devices, device detail, telemetry, automations, alerts, analytics, activity, notifications, settings, about, command console), `charts/` (telemetry chart, sparkline), `aether/` (atmosphere-panel, device-orb, pulse-card, signal-timeline, status-badge, telemetry-tile).
- API routes call Prisma directly and reuse DTO mappers from `src/lib/api.ts`; server code is not marked `'use client'`.

## Notes

- Environment vars: `DATABASE_URL` (required; SQLite in practice), `REALTIME_URL` (external realtime service URL in production), `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_REALTIME_URL`.
- README.md is the main spec (features, architecture, API reference, WebSocket events, env vars). `worklog.md` tracks progress.
- No Cursor rules, Copilot instructions, or GEMINI.md found in repo. Global skill configs live in `.agents/skills/` (shadcn, tailwind, next-best-practices, etc.).
