# Reports & exports

Download telemetry and alert history, or schedule a summary. Managed in the
dashboard under **System → Reports**. Every member can download exports
(VIEWER is read-only dashboards & reports); creating, pausing or deleting a
schedule needs ENGINEER or above.

## Quick exports

| Export           | Contents                                                                                                                       | Formats   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Telemetry export | Raw readings for ranges up to 2 days; hourly aggregates (avg/min/max/samples) for longer ranges                                | CSV, JSON |
| Alert history    | Triggered → acknowledged → resolved, duration, who acknowledged                                                                | CSV, JSON |
| Energy summary   | Per power-reporting device: kWh (trapezoidal integration of the `power` sensor), avg/peak watts, covered hours, estimated cost | CSV       |
| Fleet health     | Per device: status, health, battery, signal, last seen, alerts in range                                                        | CSV, JSON |

Each export takes a range (24 hours – 90 days in the UI, up to 366 via the
API) and an optional single device. Exports are capped at 100,000 rows; the
`X-Report-Truncated` response header says when the cap was hit. CSV fields
are RFC 4180-encoded and formula-injection-guarded.

Energy cost uses the rate you enter, else the saved organization tariff
(**Overview → Energy** / Settings, see `docs/energy.md`), else
`ENERGY_RATE_PER_KWH` (default `0.15`, or ৳12.50 for BDT workspaces). Gaps longer than 2 hours between power samples are not
integrated across, so kWh is a lower bound and `covered_hours` states how
much of the window the samples actually span. Devices without a `power`
sensor do not appear in the energy export.

## Saved & scheduled reports

A saved report is an export definition (kind, range, device, format) plus an
optional schedule: daily, weekly (weekday) or monthly (day 1–28), at a time
interpreted in **UTC**. **Run now** generates and downloads immediately
without touching the schedule.

Scheduled runs are executed by the cron endpoint:

```bash
curl https://your-sensorgrid.example/api/reports/cron \
  -H "Authorization: Bearer $CRON_SECRET"
```

`vercel.json` declares this as a daily Vercel Cron (`5 0 * * *`) — Vercel's
Hobby plan rejects more frequent schedules and fails the deployment, so
call the endpoint hourly from an external scheduler if you need finer
timing. Set
`CRON_SECRET` in the deployment environment or the endpoint returns `503`
and schedules never run. Each run:

1. generates the file for the trailing range,
2. logs it under **Recent exports** (source `scheduled`),
3. posts an in-app notification, and
4. stamps `lastRunAt` / `nextRunAt` on the config.

> **Email is not sent.** There is no mail provider configured in SensorGrid
> yet, so recipients are stored on the config but nothing is mailed — the
> screen banner and each run's note say exactly that. When a mail transport
> lands, `emailConfigured()` in `src/lib/reports-server.ts` is the switch.

## Recent exports & re-download

Every export (manual, run-now, scheduled) is logged with filename, range,
row count and byte size. File bytes are **not stored**: re-download
regenerates from the recorded kind/range/device/format, so it reflects
current data for that historical window.

## Telemetry aggregates

`TelemetryAggregate` (hour + day buckets) is written by:

- the seed (from seeded readings),
- a backfill that runs automatically before any long-range telemetry
  export, and
- the cron endpoint, which refreshes the last 48 hours on every call.

Backfill is idempotent (upsert on device/sensor/bucket/start) and bounded
to 92 days per call, processed day by day.

## API

| Route                                | Method   | Who                  | Purpose                                |
| ------------------------------------ | -------- | -------------------- | -------------------------------------- |
| `/api/reports`                       | GET      | any member           | Configs, recent exports, devices       |
| `/api/reports/export`                | POST     | any member           | Generate + download, logs export       |
| `/api/reports/configs`               | POST     | ENGINEER+            | Create saved/scheduled report          |
| `/api/reports/configs/[id]`          | PATCH    | ENGINEER+            | Edit, or `{enabled}` pause/resume      |
| `/api/reports/configs/[id]`          | DELETE   | ENGINEER+            | Delete (past exports stay logged)      |
| `/api/reports/configs/[id]/run`      | POST     | ENGINEER+            | Run now + download                     |
| `/api/reports/exports/[id]/download` | GET      | any member           | Re-download (regenerated)              |
| `/api/reports/cron`                  | GET/POST | `CRON_SECRET` bearer | Run due schedules + refresh aggregates |
