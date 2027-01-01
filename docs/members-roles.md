# Members & Roles

Who can do what in the workspace. Managed in the dashboard under
**System → Members**. Everyone can view the roster; managing it needs
ADMIN or above.

## Roles

| Role     | Access summary                       |
| -------- | ------------------------------------ |
| OWNER    | Everything, incl. billing & deletion |
| ADMIN    | Devices, automations, members        |
| ENGINEER | Devices, telemetry, commands         |
| OPERATOR | Acknowledge alerts, run scenes       |
| VIEWER   | Read-only dashboards & reports       |

The matrix is enforced server-side on every guarded route (twin edits and
commands need ENGINEER+, scene apply OPERATOR+, tariff and floorplan
editing ENGINEER+, developer keys/webhooks OWNER/ADMIN). The UI disables
actions the API would reject, using the same guard functions
(`src/lib/roles.ts`), so the two cannot drift apart.

## Roster guards

- You cannot change your own role or remove yourself.
- Only an owner can change or remove an owner; the last owner can be
  neither demoted nor removed.
- Admins manage the roster but cannot grant ADMIN or OWNER — minting
  peers or superiors is owner-only, so an admin can never escalate itself.

## Invitations

- Invite by email + role (ADMIN, ENGINEER, OPERATOR or VIEWER — OWNER is
  never invitable, so a leaked link can never mint an owner).
- **There is no mailer wired up.** Inviting creates a shareable
  `/invite/<token>` link that you send yourself; nothing is emailed.
- Links expire after **7 days**. Pending invitations can be resent
  (new link) or revoked from the Members screen.

## API

| Route                                                | Method             | Notes                                              |
| ---------------------------------------------------- | ------------------ | -------------------------------------------------- |
| `/api/org/members`                                   | `GET`              | Roster + pending invitations                       |
| `/api/org/members/invite`                            | `POST`             | Create invitation, returns shareable link (ADMIN+) |
| `/api/org/members/[memberId]`                        | `PATCH` / `DELETE` | Change role / remove member (guards above)         |
| `/api/org/members/invitations/[invitationId]`        | `DELETE`           | Revoke invitation                                  |
| `/api/org/members/invitations/[invitationId]/resend` | `POST`             | Issue a fresh link                                 |
| `/api/invitations/accept`                            | `POST`             | Accept an invitation token                         |

> Current auth note: the app runs a single seeded demo workspace and the
> actor resolves to the demo operator — there is no real session yet.
> Role checks already run against the database membership, so the matrix
> above is what a real session will be held to.
