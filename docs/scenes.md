# Scenes

Named target states across devices. Managed in the dashboard under
**Operations → Scenes** (`/app?view=scenes`). Every member can view;
applying a scene needs OPERATOR or above (the role matrix's "run scenes"),
creating/editing/toggling/deleting needs ENGINEER or above.

## How applying works

- A scene is a list of actions; each action writes **one twin desired key**
  on one device (e.g. `brightness = 20`, `led = "off"`, `outlet3 = true`).
- **Apply now** merges the actions into each device's desired state and
  dispatches **one Command per device** carrying only the pending delta —
  the same shadow semantics as Device Twin apply. Commands appear in the
  Command Console with sender `Scene · <name>`.
- **Confirmation is derived live from twin reported state, never stored:**
  `Reported` means the device reported exactly the target value;
  `Pending…` means reachable but not confirmed yet; `Offline — pending`
  means the delta is waiting in desired state and applies when the device
  reconnects. Nothing is marked confirmed on dispatch.
- The card **toggle arms the schedule only**. A disarmed scene still
  applies manually; a manual apply never suppresses today's scheduled run.
- Deleting a scene is not an undo: desired state already applied stays.

## Schedule

Optional **daily** time per scene (`scheduleTime`, `HH:MM`), interpreted in
the organization timezone (`Organization.timezone`, seeded `Asia/Dhaka`) —
the same zone Energy uses for day boundaries. Empty = manual only.

There is **no always-on worker**: scheduled scenes fire when a scheduler
calls `GET`/`POST /api/scenes/cron` with `Authorization: Bearer $CRON_SECRET`
(`vercel.json` runs it once daily, `15 0 * * *`, because Vercel's Hobby
plan rejects more frequent cron schedules and fails the deployment; call
it every 15 minutes from an external scheduler for finer timing). The runner applies
armed scenes whose daily instant has passed today and which have not run
since — **same-day catch-up only**, so a scene missed while cron was down
does not fire a day late. Creating or arming a scene after today's instant
stamps it as already-handled for today, so it first runs tomorrow instead
of firing an unasked catch-up. Without `CRON_SECRET` the endpoint returns
503 and the Scenes screen says scheduled scenes will not fire on their own.
Scheduled runs post an in-app notification; manual applies do not.

## Integrations

- **Audit log:** `scene.create`, `scene.update`, `scene.enable`,
  `scene.disable`, `scene.delete`, `scene.apply` (target type `SCENE`;
  apply metadata carries the source — `manual` / `scheduled` /
  `automation` — and the per-device outcomes).
- **Webhooks:** subscribe to `scene.applied` (Developer screen) to receive
  every apply with scene id/name, source, actor and per-device results.
- **Automations:** the **Apply Scene** action node applies a saved scene
  through the exact same path (audit + webhook included). If the scene was
  deleted, the execution log says so and nothing is applied.

## Demo seed

`scripts/seed.ts` seeds the four design scenes over the seeded fleet —
Morning (daily 07:00, armed), Movie (manual, armed), Bedtime (daily 23:30,
disarmed), Away (manual, disarmed) — 6/4/8/7 devices. Every action writes a
real twin key, so the chips tell the truth on a fresh seed: Movie's bedroom
`led = off` is Pending (the hub still reports `on`) and the garage `door`
actions are Offline-pending. Re-seeding resets these four scenes, like the
seeded automations.

## API

| Endpoint                     | Who       | What                                                              |
| ---------------------------- | --------- | ----------------------------------------------------------------- |
| `GET /api/scenes`            | any member | Cards + builder actions with live confirmation, device options, actor access, cron flag |
| `POST /api/scenes`           | ENGINEER+ | Create `{ name, description, icon, enabled, scheduleTime, actions[] }` |
| `PATCH /api/scenes/[id]`     | ENGINEER+ | Full edit, or bare `{ enabled }` to arm/disarm the schedule       |
| `DELETE /api/scenes/[id]`    | ENGINEER+ | Delete (actions cascade; applied desired state is left as-is)     |
| `POST /api/scenes/[id]/apply` | OPERATOR+ | Apply now; per-device outcomes + refreshed scene                 |
| `GET/POST /api/scenes/cron`  | cron      | Bearer `CRON_SECRET`; applies due armed scenes                    |

Action targets are scalars (string / number / boolean / null). The builder
parses `true`/`false` and plain numbers into typed values; anything else
stays a string, so `led = off` and `led = false` remain distinct targets
for devices that use different conventions. The organization is always
resolved from the signed-in actor, never from a client-supplied id.

## Migration

`prisma/migrations/20270101160000_scenes` adds the `Scene` and
`SceneAction` tables (additive; no existing rows touched). Rollback is
dropping both tables.
