# 0033. NPCs after the gateway: the panel oversees, the cluster client's studio manages

- **Status:** Proposed (2026-12-01, revised by the NPC work's owner; to be accepted by the
  maintainer). Supersedes this ADR's first version (2026-11-29), which brought the cluster
  client's features into the panel (see "History").
- **Date:** 2026-11-29, revised 2026-12-01
- **Deciders:** maintainer, back team (`npc`)
- **Scope:** Game services (`npc`), Frontend
- **Amends:** [ADR 0031](./0031-npc-section.md) (the NPCs section)
- **Builds on:** [ADR 0024](./0024-game-services-social-first.md),
  [ADR 0023](./0023-keycloak-authentication.md), [ADR 0011](./0011-bff-hono.md)

## Context

Since ADR 0031 the back team split the `npc` service (`DyingStar-game/services` › `npc/`, branch
`feat/npc-llm-harness`, read 2026-12-01; not on `develop` yet):

- **The service is now a gateway** (`docs/NPC_GATEWAY.md`, `MIGRATION_CLIENT_CLUSTER.md`). It
  plays no NPC. It keeps **who the NPCs are** (Keycloak account, names, planet, the gateway
  token whose client declared them), **the gateway tokens** (an NPC client's key, how many NPCs
  it may declare, vehicles, the game services granted), **moderation** (silence, move, stop,
  kick, quarantine, ban, an audit; a client's memory read on request; a game master's dialogue)
  and the events. Its Admin API keeps the person's token and the same roles (reads `moderator`+,
  writes `admin` / `supervisor`).
- **NPC clients play them** (`npc-client`): each declares its NPCs to the gateway and keeps how
  they live (memory, needs, characters, minds, dialogues, schedules) in its own store. **The
  project runs one in the cluster** ("the cluster client"), which plays the project's NPCs
  (storekeepers, villagers) and those made from characters.
- **Every client has a studio**, its own web interface (`npc/studio`, served by the client):
  My NPCs, characters, templates, roles, dialogues, schedules, villages and workplaces, tasks,
  logs, an NPC's configuration, pause / resume, the language model. Clients run by people
  outside the staff use it and will never reach the panel, so it exists whatever the panel
  does.
- **The cluster client's studio is already reachable by the staff**: an HTTPRoute of its own
  (chart `service-npc` › `clusterClient.studioRoute`, dev: `npc-studio.dyingstar.local`), and
  staff sign in with **the game's Keycloak** (public client `npc-studio`, code + PKCE). Its API
  checks the same roles as the panel (reads `moderator`+, writes `admin` / `supervisor`) and
  logs who changes what.

The first version of this ADR rebuilt the studio's management views in the panel (routines,
villages, tasks, logs, configuration, declare, pause) over the cluster client's API, with a
shared token held by the BFF. Two days later the client had moved on (characters and templates,
meal and mandatory places gone, activities reduced to `work` / `off`, two grid letters) and the
panel's copy, pinned on 2026-11-29, showed the old model mixed with the new: the same features
in two interfaces, the panel's always behind.

## Options considered

1. **The panel calls the cluster client** for how its NPCs live (this ADR's first version). One
   interface for the staff; but a second copy of the studio to keep in step with every client
   release, a shared secret in the BFF, and the BFF as the only guard of the client's writes.
2. **The gateway relays** the panel's calls to the cluster client. Refused by the back team: the
   gateway is a relay and a control point, never a data service.
3. **The studio inside the panel** (iframe, shared module). One screen; but two repositories,
   maintainers and release cycles bound together, and the studio's sign-in, routing and styles
   nested in the panel's.
4. **Each where it belongs, linked**: the panel oversees all clients through the gateway; the
   cluster client's studio manages how the cluster's NPCs live; the panel links to it (and back),
   the same Keycloak session making the crossing seamless.

## Decision

We will take **option 4**.

### Who does what

| | The panel (`npc`, the gateway) | The cluster client's studio |
|---|---|---|
| Concern | Oversight of **every** client's NPCs, and control | How **the cluster's** NPCs live |
| Holds | Global switch and counts; roster (all NPCs, the token holding each, live state); identity (names, planet, notes, Keycloak account); deletion; gateway tokens; moderation and its audit; events | Characters, templates, roles, dialogues; schedules and activity → actions; villages and workplaces; an NPC's configuration; manual tasks; logs; declare, pause / resume; language model |
| Upstream | `NPC_URL`, the person's token (unchanged) | none from the panel: the browser goes to the studio |
| Contract | `contracts/src/npc/openapi.yaml` only | none in the panel (`contracts/src/npc-client` removed) |

Moderation stays in the panel on purpose: it applies to any client's NPCs, and a client's owner
must not be the one moderating them.

### The crossing

- **Panel → studio.** A setting `NPC_STUDIO_URL` (the studio's public address, e.g.
  `http://npc-studio.dyingstar.local`; unset: no links), given to the SPA by the BFF with the
  panel's configuration. A public address, not an internal one: ADR 0011 is kept, the BFF still
  holds no internal URL of the client and no secret of it.
  - Section header: **Open the studio** (`npc.view`), and **Add NPCs** becomes a link to the
    studio's My NPCs (`#/npcs`), where they are made from a character.
  - Roster: for an NPC held by the cluster client's token (`provisioned`), **Open in the studio**
    (`#/npcs/{id}`); another client's NPC has no link, its studio is its owner's.
  - An NPC's page: the same link in its header; its tabs are those of the gateway only
    (overview, moderation, events, identity).
- **Studio → panel.** The client gets `NPC_CLIENT_ADMIN_URL` (optional): an NPC's page in the
  studio links to its moderation in the panel (`/npcs/{id}?tab=moderation`).
- Links open in a new tab (the studio keeps its session per tab, `sessionStorage`).

### One person, one session (Keycloak)

Both are clients of the same realm: the panel (confidential client, the BFF's session, ADR
0023) and the studio (`npc-studio`, public, PKCE). Keycloak's own session (its cookie on the
auth domain) is what makes the crossing seamless:

- **Sign-in.** Signed in to the panel, a person opening the studio is sent to Keycloak and back
  at once, without typing a password. The studio keeps the address asked for (`#/npcs/{id}`)
  across the redirect. **To change in the studio** (back team): sign in automatically on
  arrival (today a "Sign in" button is clicked first), with `prompt=none` first and the button
  only when Keycloak answers `login_required`.
- **Rights.** The same realm roles, read the same way: `moderator` reads, `admin` /
  `supervisor` write, in the studio's API (`src/client/api.rs`) as in the panel
  (`PERMISSION_ROLES`: `npc.view`, `npc.manage`). A role changed in Keycloak changes both. Who
  acts is the token's user in both audits.
- **Sign-out.** Signing out of either ends the Keycloak session. The other notices at its next
  token refresh: the studio within its access token's lifespan (5 min in dev, **24 h in
  preprod**: too long). **To decide** (back team, `keycloak-managed`): back-channel logout to
  the panel's BFF, and a shorter access token or a session check (`check_session_iframe`, or
  `prompt=none` on focus) in the studio.
- **Look.** The studio already takes the panel's palette; same fonts and a "DyingStar admin"
  header link keep it one product to the eye.

## Consequences

- The panel loses the views and routes it had copied: in the BFF, `clients/npcClient.ts`, the
  cluster-client half of `routes/npc.ts` (`/client`, `/npcs/{id}/client|config|tasks|logs`,
  `/task-kinds`, `/schedule/*`, `/villages*`, `POST /npcs`, `/npcs/play`, `pause`, `resume`,
  `reassign`), `NPC_CLIENT_URL` / `NPC_CLIENT_TOKEN`; in the SPA, the Routines and Villages
  tabs, the Routine / Tasks / Logs / Configuration (the client's part) tabs, `NpcAddDialog`,
  pause / resume in `NpcRemoveDialog` and the roster, `NpcRoutineCard`, `NpcPatternEditor`,
  `ScheduleImportDialog`, `ActivityActionsEditor`, `WorkplaceDialog`, `NpcTasks`,
  `NpcTaskDialog`, `NpcLogs`, their i18n keys; `contracts/src/npc-client`,
  `createNpcClientMock`. The remove dialog keeps deletion (`bulk-delete`, the word typed).
- The roster no longer merges the cluster client's role and village: it shows what the gateway
  knows (token, live state, current action and its source `client` / `moderation`).
- No shared secret in the BFF any more; the Secret `service-npc-cluster-client-api` stays for
  machines only (or goes, if nothing else uses it). The chart `dyingstar-admin` drops its
  `NPC_CLIENT_*` and gains `NPC_STUDIO_URL`.
- The studio becomes part of the staff's tools: its route and the `npc-studio` Keycloak client
  must exist in every environment where the panel manages NPCs (today dev only: preprod needs
  `clusterClient.studioRoute`, the client in `keycloak-managed/preprod`, and its redirect URIs).
- Two interfaces for one section: acceptable only if the links are where the person looks
  (header, roster row, NPC page) and sign-in never asks twice.
- Leftovers of the old model in the gateway's part (texts of spawn / despawn, "enabled" /
  "running" counts) are renamed with this change: `enabled` = declared by a client, `running` =
  played by a connected client.

### Open questions

1. Rights: the gateway tokens' writes need `admin` in the service; should the panel ask for a
   distinct permission (`npc.tokens`) rather than `npc.manage`?
2. Sign-out across both (back-channel logout, token lifespan in preprod): see above.
3. Other clients' studios: their owners' business; the panel only moderates their NPCs. Is that
   enough, or should a token carry a studio address the panel may link to?
4. The back team: push `npc` to `develop`, then re-pin `contracts/src/npc/openapi.yaml`.

## History

- **2026-11-29** — first version: option 1, the BFF calling the cluster client's operator API
  (`service-npc-cluster-client:9500`, shared token `NPC_CLIENT_API_TOKEN`, `X-Npc-Actor`) and the
  panel rebuilding its routines, villages, tasks, logs and configuration. Implemented on the
  branch, never merged.
- **2026-12-01** — revised to option 4: the copy fell behind the client within two days, and the
  cluster client's studio already had the staff's Keycloak sign-in and the same roles.
