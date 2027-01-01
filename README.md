# SensorGrid

## IoT Device Intelligence & Automation Platform

> **Connect. Observe. Automate.**

SensorGrid is a self-hosted IoT platform: connect devices, stream realtime
sensor telemetry, chart history, control devices through their digital
twins, automate with rules and scenes, get alerted, and watch energy use —
from one calm, data-first dashboard. Free and open source (MIT), no cloud
account, no paid plan.

The seeded demo workspace has **8 simulated devices** (home, greenhouse,
server room), demo members and masked demo API keys — demo data, not real
hardware or users.

![SensorGrid dashboard — real screen, demo data](public/screens/dashboard.png)

## What's inside

**Overview**

- **Dashboard** — fleet status, live environment overview, device cards.
- **Devices** — fleet grid with online/offline/warning/critical states;
  per-device detail with telemetry, controls, history and the **Device
  Twin** tab (desired vs reported state, pending delta, apply, sync
  history — [docs](docs/device-twin.md)).
- **Telemetry** — cross-device time-series explorer, 1h–30d, streamed live.
- **Analytics** — aggregated metrics, telemetry volume, sensor trends.
- **Floorplan** — devices pinned where they physically live, per floor,
  with live status and readings ([docs](docs/floorplan.md)).
- **Energy** — per-device kWh from power telemetry, daily bars, live draw
  and estimated cost at your tariff — estimates labelled, partial coverage
  stated ([docs](docs/energy.md)).

**Operations**

- **Automations** — visual flow builder for device automation rules.
- **Scenes** — named target states across devices (Morning, Movie,
  Bedtime, Away in the demo); apply now or on a daily schedule,
  confirmation derived from twin reported state ([docs](docs/scenes.md)).
- **Alerts** — threshold rules with hysteresis/cooldowns and a
  triggered → acknowledged → resolved lifecycle.
- **Command Console** — send commands and watch acknowledgements.

**System**

- **Reports** — CSV/JSON exports (telemetry, alert history, energy
  summary, fleet health) plus saved, scheduled reports
  ([docs](docs/reports.md)).
- **Developer** — scoped API keys (shown once, stored hashed) and signed
  webhooks with retries and an SSRF guard ([docs](docs/developer-api.md)).
- **Members** — OWNER/ADMIN/ENGINEER/OPERATOR/VIEWER role matrix enforced
  server-side; invitations are shareable links (no mailer yet)
  ([docs](docs/members-roles.md)).
- **Notifications, Activity Log, Settings** — in-app notifications, audit
  trail for every action, workspace settings (tariff, currency, timezone).

More real screens (demo data): [Devices](public/screens/devices.png) ·
[Telemetry](public/screens/telemetry.png) ·
[Analytics](public/screens/analytics.png) ·
[Floorplan](public/screens/floorplan.png) ·
[Energy](public/screens/energy.png) ·
[Scenes](public/screens/scenes.png) ·
[Device Twin](public/screens/twin.png) ·
[Reports](public/screens/reports.png) ·
[Developer](public/screens/developer.png) ·
[Members](public/screens/members.png)

Full guides: [docs/](docs/README.md).

## Architecture

- **Next.js App Router** (`src/app/`) with TypeScript, React 19 and
  Tailwind CSS 4; the dashboard is a single-page view switcher at `/app`
  (deep links like `/app?view=energy` or `/app?device=<id>&tab=twin`).
- **Prisma + PostgreSQL** (`prisma/schema.prisma`). Migrations in
  `prisma/migrations/` are incremental on top of the original schema —
  a brand-new database is created with `db:push`, an existing one is
  upgraded with `prisma migrate deploy`.
- **Server-Sent Events** via `/api/realtime` for realtime streaming, with
  an in-process engine tick (telemetry, health, automations, alerts,
  commands) — no separate socket server.
- **Cron endpoints** for scheduled reports (`/api/reports/cron`) and scene
  schedules (`/api/scenes/cron`), guarded by `CRON_SECRET`; `vercel.json`
  schedules both on Vercel.

## Local development

Requires Node 20+, pnpm and a PostgreSQL database.

```bash
pnpm install
cp .env.example .env   # set DATABASE_URL to your PostgreSQL
pnpm run db:push       # create the schema in a fresh database
pnpm run seed          # demo workspace: 8 simulated devices, members, scenes…
pnpm run dev
```

Open `http://localhost:3000` — landing page at `/`, dashboard at `/app`.

> **Reseed warning:** `pnpm run seed` rewrites the demo workspace
> (telemetry history is regenerated; demo members, keys, scenes and
> schedules are reset to seed state). A tariff saved in the UI survives.
> Never reseed a database whose data you care about.

## Environment variables

See [`.env.example`](.env.example). The ones that matter:

| Variable                            | Required      | Purpose                                                                                                                         |
| ----------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                      | yes           | PostgreSQL connection string                                                                                                    |
| `CRON_SECRET`                       | for schedules | Bearer secret for `/api/reports/cron` + `/api/scenes/cron`. Without it both return `503` and scheduled reports/scenes never run |
| `ENERGY_RATE_PER_KWH`               | no            | Fallback energy price until a tariff is saved on the organization (default `0.15`, ৳12.50 for BDT workspaces)                   |
| `SENSORGRID_ALLOW_PRIVATE_WEBHOOKS` | no            | `1` allows webhook targets on private IPs (local development only — disables the SSRF guard)                                    |

## Deploy checklist

1. Provision PostgreSQL; set `DATABASE_URL`.
2. Fresh database: `pnpm run db:push`. Existing database: apply the
   incremental migrations with `pnpm exec prisma migrate deploy`
   (developer keys/webhooks, reports, floorplan pins, energy tariff,
   scenes — in that order).
3. Set `CRON_SECRET` and make sure a cron caller hits
   `/api/reports/cron` and `/api/scenes/cron` with
   `Authorization: Bearer <CRON_SECRET>` (`vercel.json` already schedules
   both on Vercel; Vercel sends the secret automatically when the env var
   is set).
4. Seed only if you want the demo workspace — and read the reseed warning
   above first.
5. `pnpm run build && pnpm run start`, or deploy to Vercel
   (`vercel.json` is included).

## Verify

```bash
pnpm run test        # vitest unit tests
pnpm run typecheck   # tsc --noEmit
pnpm run lint        # eslint
pnpm run build       # production build
```

## Licence

MIT — see [LICENSE](LICENSE).
