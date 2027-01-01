# Device Twin

Desired vs reported state for one device. Open it from **Devices → a device
→ Twin tab** (deep link: `/app?device=<deviceId>&tab=twin`). Every member
can view it; editing desired state or applying needs ENGINEER or above.

## Semantics

Shadow-style, the same model Scenes build on:

- **Desired** is what the operator wants the device to be
  (`led = "off"`, `reportIntervalSec = 10`).
- **Reported** is what the device last said it is. It also carries live
  sensor readings written by the engine — those are telemetry, never a
  difference the operator has to resolve.
- The **pending delta** is only the desired keys the device has not yet
  reported back with the same value (`changed` or `not-reported`).
  Reported-only keys never count toward it.

## Editing and applying

- Edit desired values inline or as JSON, add/remove properties, then
  **Save desired** (stores only) or **Apply delta → send command**.
- Apply dispatches **one Command** carrying just the delta payload; the
  engine ack merges it into reported state. Already in sync: saves only,
  no command.
- Device offline: desired state is stored and the delta stays pending —
  it applies when the device reconnects. Nothing is marked confirmed on
  dispatch; confirmation is derived from reported state.
- Every save bumps the twin **version** and writes a **sync history**
  entry (time, change, by whom, Applied/Superseded).

## API

| Route                                | Method  | Notes                                                                 |
| ------------------------------------ | ------- | --------------------------------------------------------------------- |
| `/api/devices/[deviceId]/twin`       | `GET`   | Desired, reported, delta, version, sync history                       |
| `/api/devices/[deviceId]/twin`       | `PATCH` | Save desired state (ENGINEER+)                                        |
| `/api/devices/[deviceId]/twin/apply` | `POST`  | Save (if body carries `desired`) + dispatch delta command (ENGINEER+) |

Delta maths lives in `src/lib/twin.ts` and is shared by the API, the Twin
screen and [Scenes](scenes.md), so they cannot disagree.
