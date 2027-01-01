# Energy

Power, consumption and estimated cost. Managed in the dashboard under
**Overview → Energy** (`/app?view=energy`). Every member can view it;
editing the tariff needs ENGINEER or above (OWNER/ADMIN/ENGINEER).

## How the numbers are built

- **kWh** is trapezoidal integration of each device's `power` sensor
  (instantaneous watts) — the exact same segment maths as the Reports
  energy export (`powerSegments` in `src/lib/reports.ts`, window-clipped in
  `src/lib/energy.ts`), so the screen and the export cannot disagree.
- **Ranges** are local calendar days in the organization's timezone
  (`Organization.timezone`, seeded `Asia/Dhaka`): Today is local midnight →
  now; 7d/30d are the last 7/30 local days including today, so the daily
  bars sum to the total. The comparison window is the equal duration
  immediately before, so a partial today is compared like-for-like.
- **Gaps over 2 hours are not integrated across** (a device that was
  offline did not draw the interpolated load). Totals are therefore a
  **lower bound** whenever coverage is partial; the screen states coverage
  %, covered device-hours and sample counts.
- **Estimated cost** = kWh × tariff. It is an estimate, not a metered
  bill, and is labelled as such. When coverage is partial the cost is a
  lower bound too.
- **Live draw** sums only readings fresh within 15 minutes. If none are
  fresh the card shows `—` and when power was last reported, instead of
  presenting a stale reading as live.
- **Devices without a `power` sensor are excluded** and counted on screen.
  Their consumption is never estimated or invented.

## Tariff

The tariff (price per kWh + currency) is an organization setting:
`Organization.energyTariffPerKwh` / `energyCurrency`, edited on the Energy
screen or in **Settings → Energy tariff** (`PATCH /api/energy/tariff`,
audited as `energy.tariff_update`). VIEWER/OPERATOR members see it
read-only and the API rejects their edits with 403.

Resolution order when no tariff is saved: `ENERGY_RATE_PER_KWH`, then a
built-in default (৳12.50 for BDT workspaces, 0.15 otherwise). The screen
labels an unsaved tariff's source. The Reports energy export uses the same
order after any explicit per-export/config rate.

Currencies: BDT (৳), USD ($), EUR (€), GBP (£), INR (₹). The tariff must
be between 0 and 10000 per kWh.

## Demo seed

`scripts/seed.ts` seeds four power-reporting devices (Office Power Strip,
Server Room Gateway, Kitchen Raspberry Pi, Living Room ESP32) with
per-device load profiles by Dhaka local hour — office day load with a
Fri/Sat weekend dip, flat server load, kitchen/living curves — and 62 days
of power telemetry at 30-minute intervals, so Today/7d/30d and their
previous windows all have real samples. The demo org is seeded with
৳12.50/kWh; a tariff saved in the UI survives re-seeds. The realtime
engine ticks matching per-device power bases, so live draw agrees with
the seeded history.

## API

| Endpoint              | Who        | What                                                       |
| --------------------- | ---------- | ---------------------------------------------------------- |
| `GET /api/energy`     | any member | `?range=today\|7d\|30d` — totals, cost, live draw, daily bars, per-device breakdown, coverage |
| `PATCH /api/energy/tariff` | ENGINEER+ | Save `{ tariffPerKwh, currency }`                     |

The organization is always resolved from the signed-in actor, never from a
client-supplied id.

## Migration

`prisma/migrations/20270101150000_energy_tariff` adds
`Organization.energyTariffPerKwh` (nullable), `energyCurrency` (default
`BDT`) and `timezone` (default `Asia/Dhaka`). It is additive and safe on a
live database; existing workspaces keep a NULL tariff (env/default
resolution) until one is saved. Rollback is dropping the three columns.
