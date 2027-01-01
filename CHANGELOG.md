# Changelog

All notable changes to **SensorGrid** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2027-01-02

### Added

- **Device Twin** screen (Devices → device → Twin): desired vs reported
  state, pending delta editor, apply-as-command, sync history.
- **Members & Roles** screen: OWNER/ADMIN/ENGINEER/OPERATOR/VIEWER matrix
  enforced server-side, shareable invitation links (7-day expiry).
- **Developer** screen: scoped API keys (shown once, SHA-256 hashed) and
  signed webhooks with retries and an SSRF guard.
- **Reports & Exports** screen: telemetry/alert/energy/fleet CSV+JSON
  exports and saved scheduled reports via `/api/reports/cron`.
- **Map & Floorplan** screen: per-floor canvases with draggable device pins.
- **Energy** screen: per-device kWh, daily consumption, live draw and
  estimated cost at the organization tariff (estimates labelled).
- **Scenes** screen: named target states across devices, apply now or on a
  daily schedule via `/api/scenes/cron`; confirmation derived from twin
  reported state. `scene.applied` is a subscribable webhook event.
- Docs index (`docs/README.md`) plus Device Twin and Members & Roles guides;
  README rewritten with the full feature list, env vars and deploy checklist.

### Changed

- Landing "What's inside" now shows all eleven real screens (demo data);
  removed unverified shareable-read-only-link and demo tour claims.
- `.env.example`: documented `CRON_SECRET` and
  `SENSORGRID_ALLOW_PRIVATE_WEBHOOKS`; dropped unused realtime URL vars.

### Fixed

- Logout from the demo dashboard now returns to the landing page.
- Vercel cron schedules changed to daily (Hobby plan limit) so
  deployments succeed again.
- Stopped tracking `.env` in git (stale SQLite placeholder only);
  `allowedDevOrigins` added for localhost and LAN development.

## [1.0.0] - 2026-09-12

### Added

- **IoT Fleet Intelligence & Automation Platform** initial release.
- **Serverless SSE Engine** replacing legacy Socket.IO for Vercel edge/serverless compatibility.
- **Digital Twin Architecture** for desired vs reported device states.
- **Visual Flow Builder** for device automation rules using `@xyflow/react`.
- **Aether Grid Design System** with dark/light themes and responsive components.
- **Telemetry Explorer & Analytics** with live multi-sensor charts and trend visualization.
- **Alert & Command Management** with lifecycle states (Triggered/Ack/Resolved).
- **Prisma & SQLite/PostgreSQL** dual database configuration.
- **Vercel & Neon Integration** documentation and live deployment endpoints.
- **Developer Workflows**: Added GitHub Actions CI, linting, typechecking, Prettier formatting, auto changelog generator, and issue templates.
