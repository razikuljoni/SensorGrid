# Map & Floorplan

Devices placed where they physically live. Managed in the dashboard under
**Overview → Floorplan** (`/app?view=floorplan`). Every member can view it;
moving pins or changing the background image needs ENGINEER or above.

## How the plan is built

- Each **FLOOR** location is a tab (Ground Floor, First Floor, …). Its
  **ROOM/ZONE** children are the rooms on that floor's canvas.
- A room's rectangle is stored in `Location.metadata.floorplanRect`
  (`{ x, y, w, h }`, percent of the canvas). Rooms without one share a
  deterministic fallback grid, so a hand-created floor still renders.
- A device pin sits at `Device.floorplanX` / `floorplanY` (percent of the
  floor canvas, nullable). Unplaced devices (`NULL`) are shown at a
  fallback spot inside their room until someone drags them into place.
- Pins are coloured by live device status; the chip shows the latest
  reading for the device's most distinctive sensor (soil, CO₂ and power
  win over temperature). Critical/offline pins show their status instead.
  Readings refresh with the realtime stream and a 10-second refetch.
- Selecting a pin opens the drawer: status, location, last seen, signal,
  latest readings, the newest active alert (with Acknowledge for
  OPERATOR+), and the location tree with device/offline counts rolled up.
  Clicking a floor or room in the tree jumps the canvas to it.

## Editing (ENGINEER+)

**Edit layout** turns on drag mode: drag a pin and the drop saves
immediately (`PATCH /api/floorplan/devices/[deviceId]`, audited as
`floorplan.pin_move`). A focused pin can also be nudged with the arrow
keys (Shift for 5% steps). VIEWER/OPERATOR members see the plan read-only
and the API rejects their edits with 403.

### Background image

A floor can carry a background plan image, stored as a URL in
`Location.metadata.floorplanImageUrl` and rendered under the rooms and
pins. Set or clear it in edit mode
(`PATCH /api/floorplan/scopes/[locationId]`, audited as
`floorplan.image_update`).

This is **URL-only by design**: no blob/file storage is configured for
SensorGrid, so there is no upload endpoint to store image bytes in. Host
the plan image somewhere reachable over https and paste the link
(`http://` is accepted for localhost only; `data:`/`javascript:` URLs are
rejected). If the image fails to load, the screen says so and the rooms
and pins keep working.

## Demo seed layout

`scripts/seed.ts` seeds the layout from the design: Ground Floor with
Living Room, Kitchen, Greenhouse, Server Room and Garage (6 devices),
First Floor with Bedroom and Office (2 devices), stored room rectangles,
and a pin position for every device inside its room. Re-seeding resets
pin positions to the seeded spots (like device status) and refreshes the
room rectangles, but preserves a background image URL set in the UI.

## API

| Endpoint                                   | Who        | What                                              |
| ------------------------------------------ | ---------- | ------------------------------------------------- |
| `GET /api/floorplan`                       | any member | Scopes + rooms, device pins/readings/alerts, tree |
| `PATCH /api/floorplan/devices/[deviceId]`  | ENGINEER+  | Persist a pin `{ x, y }` (0–100 % of canvas)      |
| `PATCH /api/floorplan/scopes/[locationId]` | ENGINEER+  | Set/clear floor background `{ imageUrl }`         |

The organization is always resolved from the signed-in actor, never from a
client-supplied id; devices/floors outside the actor's org return 404.

## Migration

`prisma/migrations/20270101140000_floorplan_pins` adds the two nullable
`Device.floorplanX/Y` columns. It is additive and safe on a live database;
existing devices start unplaced (fallback spot in their room) until
dragged or re-seeded. Rollback is dropping the two columns.
