# SensorGrid docs

Guides for each dashboard area. The [project README](../README.md) covers
setup, environment variables and deployment.

| Guide                                             | Screen                          | What it covers                                                |
| ------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| [Device Twin](device-twin.md)                     | Devices → device → **Twin** tab | Desired vs reported state, pending delta, apply, sync history |
| [Members & Roles](members-roles.md)               | **System → Members**            | Role matrix, invitations, roster guards                       |
| [Developer API keys & webhooks](developer-api.md) | **System → Developer**          | Scoped API keys, signed webhooks, SSRF guard, retries         |
| [Reports & exports](reports.md)                   | **System → Reports**            | CSV/JSON exports, scheduled reports, cron setup               |
| [Map & Floorplan](floorplan.md)                   | **Overview → Floorplan**        | Floor tabs, device pins, layout editing                       |
| [Energy](energy.md)                               | **Overview → Energy**           | kWh integration, tariff, coverage, estimated cost             |
| [Scenes](scenes.md)                               | **Operations → Scenes**         | Named target states, apply, daily schedules                   |

## Honesty notes that apply everywhere

- The seeded workspace is a **demo**: 8 simulated devices, demo members,
  masked demo API keys. Nothing in it is real hardware or real users.
- Energy cost is an **estimate** (kWh × tariff), labelled as such; partial
  coverage makes totals a lower bound.
- Scheduled reports and scene schedules need `CRON_SECRET` set and a cron
  caller hitting the endpoints — see [Reports](reports.md) and
  [Scenes](scenes.md). Without it the cron endpoints return `503` and
  schedules never run.
- There is no mailer wired up: invitations are shareable links you send
  yourself, and scheduled reports are generated and logged, not emailed.
