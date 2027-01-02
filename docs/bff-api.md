# BFF API

The SPA's only backend: `apps/bff` ([ADR 0011](./adr/0011-bff-hono.md)). It holds the internal
URLs of the game services, signs people in ([ADR 0023](./adr/0023-keycloak-authentication.md))
and checks every call against their permissions. Request and response shapes are the Zod schemas
of `packages/schemas` (persistence, panel) and `packages/contracts` (game services); the routes
are in `apps/bff/src/app.ts` and `apps/bff/src/routes/`.

## Rules common to every route

- **Session**: every `/api/*` route needs the `ds_admin_session` cookie, set by `/auth/callback`.
  Without it: `401 UNAUTHENTICATED`; signed in without any panel role: `403 ACCESS_DENIED`.
- **Permission**: each route needs one panel permission (`packages/schemas/src/permissions.ts`),
  derived from the person's Keycloak roles; missing: `403 FORBIDDEN`. The SPA hides what the
  person may not do, the BFF refuses it.
- **Origin**: writes coming from another origin than the panel's (`PUBLIC_URL`, else the
  request's own) are refused: `403 FORBIDDEN_ORIGIN`.
- **A service not configured** (`PERSISTENCE_URL`, `SOCIAL_URL`, `ECONOMIE_URL`,
  `UNIVERSESIMULATOR_URL`, `NPC_URL`, `LAW_URL`, `MISSION_URL` unset) has no
  routes: they answer `404 NOT_FOUND`, like any unknown `/api/*` path.
- **Errors** are `{ error, message, details? }`, `error` among `ErrorCode`
  (`packages/schemas/src/common.ts`): `VALIDATION_ERROR` (400, with the Zod issues),
  `NOT_FOUND`, `ALREADY_EXISTS`, `EDIT_CONFLICT`, `UNKNOWN_OBJECT_TYPE`, `UPSTREAM_REJECTED`
  (the service refused: its status and message are passed on), `UPSTREAM_ERROR`,
  `UPSTREAM_TIMEOUT`, `UPSTREAM_UNREACHABLE`, `SIMULATION_MISSION`, `DISCOVERY_NOT_PENDING`…
- **Writes to the game services** (`social`, `economie`, `universesimulator`, `npc`, `law`, `mission`,
  and the Exploration's decisions, recorded as `persistence`) are each recorded as a JSON line on
  stdout, refused ones included: who, route, status (`lib/audit.ts`).

## Health and sign-in

| Method | Route | Notes |
|--------|-------|-------|
| GET | `/health` | `{ status, version }`, no session (Docker, Kubernetes probes) |
| GET | `/auth/login` | Redirects to Keycloak (authorization code + PKCE); `?returnTo=` a panel path |
| GET | `/auth/callback` | Keycloak's return: opens the session, sets the cookie |
| POST | `/auth/logout` | Ends the session; answers `{ redirect }`, Keycloak's sign-out URL |

## Panel

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/me` | session | The person, their roles and permissions, `access` |
| GET | `/api/panel` | session | `environment`, `gameServerName`, `services` (`persistence`, `social`, `social-management`, `economie`, `economie-wallets`, `universesimulator`, `npc`, `mission`, `inventory`): the SPA shows the modules listed |
| GET | `/api/definitions` | session | Object type definitions (`*_def.json`, ADR 0006) |
| GET | `/api/definitions/:type` | session | One definition, 404 if unknown |
| GET | `/api/terrain` | session | Bodies whose heights the game publishes, with their version and levels, and the version of what their ground is made of (`paint`, null when none); empty without `TERRAIN_URL` (ADR 0035) |
| GET | `/api/terrain/:body/:version/:nside/:pixel` | session | One tile of heights as the game's tile service serves it (HEALPix, nested), kept for good by the browser; 204 where none is published, 404 for what the channel does not list |
| GET | `/api/terrain/:body/:paint/paint/:nside/:pixel` | session | What the ground of one tile is made of: zones of rock (the last on top) and roads, read from the game's terrain modifiers with the zones covering the tile from further up; points in 1/65,536 of the tile's edge |
| GET | `/api/weather/:uuid` | `persistence.read` | The weather over a body on a 5° grid of the panel's latitudes and longitudes, its pressure systems, and the walls of dust on their way; `grid` is null without air. Shown when `WEATHER_URL` is set (ADR 0035) |
| DELETE | `/api/weather/:uuid/dust-walls/:wall` | `weather.dustWall` | Makes a wall of dust vanish; 404 for any other object |

## Persistence (items)

Shown when `PERSISTENCE_URL` is set. Permissions by method: `GET` = `persistence.read`; the
checks (`POST /items/check`, `/items/import/check`, `/items/exists`) = `persistence.check`;
`DELETE` = `persistence.delete`; other writes = `persistence.write`. Identical reads arriving
together are coalesced for `READ_CACHE_TTL_MS` (ADR 0009).

| Method | Route | Notes |
|--------|-------|-------|
| GET | `/api/items` | `parent_id` (roots: empty), `object_type` (a known type), `scenename`, `page`, `page_size` |
| GET | `/api/items/scenes` | Scenes in use (the create form's scene picker), kept 5 min |
| GET | `/api/items/:uuid` | 404 mapped from persistence |
| GET | `/api/items/:uuid/ancestors` | Walks `parent_id` up, depth guard (ADR 0005) |
| GET | `/api/items/:uuid/children-counts` | Count per known type (ADR 0005, 0008) |
| POST | `/api/items/check` | Coherence checks of one item before saving (ADR 0022) |
| POST | `/api/items/import/check` | Checks of an import's items (ADR 0019) |
| POST | `/api/items/exists` | `{ uuids[] }` → the existing ones (ADR 0004) |
| POST | `/api/items` | Create; **409 `ALREADY_EXISTS`** when the UUID exists (persistence would upsert); unknown types refused (ADR 0015) |
| POST | `/api/items/:uuid/duplicate` | With its children, next to a player or an item (ADR 0017); 201 with what was created |
| PUT | `/api/items/:uuid` | `{ object_type, base, changes, removed, force }`: re-read and field-level merge, **409 `EDIT_CONFLICT`** with the keys the game changed meanwhile (ADR 0009); 404 if unknown (no upsert) |
| DELETE | `/api/items/:uuid` | 204; persistence does not notify the game |
| GET | `/api/bodies/:uuid/map` | Everything placed on a celestial body (ADR 0018); `hide` (types counted, not loaded), `include` (one item loaded anyway); `up` of a point is its height in its building |
| GET | `/api/bodies/:uuid/around` | What stands near a place (`lat`, `lon`, `radius` in metres, 5 km at most), nearest first: scene, place, turn, of a rock its colour and mineral, of a village what its crowd is drawn from (ADR 0035) |

## Exploration (names of discovered places)

Shown when `PERSISTENCE_URL` is set (ADR 0032). The game writes one `discovery` item per place a
player discovered first (a child of the place's item); the panel reviews the names proposed for
them. Persistence cannot filter on a field: every `discovery` is read (by its exact
`object_type`, defined or not yet) and filtered in the BFF. A decision is the item's update
(field-level merge, ADR 0009); renaming the discoverer's POI in `inventory` and telling them
through `social` follow, as `svc-admin`, each best effort: a failure, an offline player, a service
not configured or without `svc-admin`, or a person without the matching permission is reported
`false` in the answer, never undoing the decision.

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/exploration/discoveries` | `persistence.read` | `status` (`pending` by default, `approved`, `refused`, `unnamed`), `kind` (a `place_kind`), `page`, `page_size` (1–100, 20) → `{ discoveries: [{ uuid, object_data }], total, page, page_size, kinds }`; pending ones oldest proposal first, the others most recent decision first; `kinds`: every `place_kind` met |
| POST | `/api/exploration/discoveries/:uuid/approve` | `persistence.write` + `social.notify` | `{ base, name? }`: `name` (the proposal by default) under the game's rule (3–40 characters, letters, digits, spaces, `'`, `-`) → `{ item, poiRenamed, notified, recorded }`. Sets `status: approved`, `approved_name`, `decided_at`; then renames the POI `poi_id` with `metadata.uncharted: false` (`PATCH /api/internal/pois/:id`, for `inventory.poiManage`), notifies the discoverer (`place_name_approved`, `{ kind, name, discoveryId }`) and records it in their activity (for `social.playerWrite`). 404 when not a discovery; **409 `DISCOVERY_NOT_PENDING`** when not awaiting review; **409 `EDIT_CONFLICT`** when its status or proposal changed since `base` |
| POST | `/api/exploration/discoveries/:uuid/refuse` | `persistence.write` + `social.notify` | `{ base, reason }` (1–500 characters) → `{ item, notified, recorded }`. Sets `status: refused`, `refusal_reason`, `decided_at`; then tells the discoverer the same two ways (`place_name_refused`, `{ kind, name, reason, discoveryId }`). Same errors |

## Journal (`/api/journal`)

What the staff changed through the panel, whatever the service (ADR 0035): kept by the BFF in its database for `JOURNAL_DAYS` days (ADR 0036), in memory without one.

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/journal?before&section&user&target` | the section's (`JOURNAL_SECTIONS`) | 50 lines, the newest first; the same action done several times within 5 minutes is one line with a `count`; `next` is the `before` of the next page |

## The team — `/api/team`

Working together ([ADR 0037](./adr/0037-working-together.md)). None of it is in the journal.

| Method | Path | What |
|---|---|---|
| `POST` | `/live` | `{look, discreet, after}`: says where one looks; answers who else is there, what they changed since `after`, and the `last` change |
| `GET` | `/notes?body=` | the notes left on a body, the newest first (200 at most) |
| `POST` | `/notes` | leaves one: `{bodyId, lat, lon, text}` |
| `DELETE` | `/notes/:id` | its author, or `persistence.delete` |

A write with `X-Seen-Change: <last>` answers **409 `CHANGED_MEANWHILE`** when someone else changed the same
thing after that change; `details.change` says who and what. Without the header nothing is checked.

## `social`

Shown when `SOCIAL_URL` is set; every route needs `social.moderate` (`moderator`, `admin`,
`supervisor`) on top of its own. Reading and moderation call `social` **with the person's
token** (its Admin API, which checks the roles again and logs the actor); organisation
management calls its Interne API **as `svc-admin`**, listed as `social-management` when
`SVC_ADMIN_CLIENT_SECRET` is set (ADR 0023 › Social — management).

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/social/stats` | `social.moderate` | Moderation overview |
| GET | `/api/social/log` | same | Moderation log |
| GET | `/api/social/reports` · `/reports/:id` | same | Reports |
| PATCH | `/api/social/reports/:id` | the report's level¹ | `{ status, note? }`: claim (`reviewing`) first, then `resolved` or `dismissed`; 409 otherwise |
| POST | `/api/social/reports/:id/escalate` | the report's level¹ | One level up, back to `open` |
| GET | `/api/social/report-cases` | same as reports | Open and claimed reports by who they are about: 50 cases at most, read in at most 10 pages; `complete: false` when some are left out |
| POST | `/api/social/players/:playerId/message` | `social.notify` | `{ message }` (≤ 500) shown on the screen of a player in game → `{ delivered }`; not kept for later when they are away. The words are in the journal |
| POST | `/api/social/reports/actions` | each report's level¹ | `{ ids (≤ 50), action, note? }`: `reviewing`, `resolved`, `dismissed` or `escalate`, one report after the other; `{ done, failed }` |
| GET | `/api/social/sanctions` | `social.moderate` | Sanctions |
| POST | `/api/social/players/:playerId/sanctions` | `social.moderate`; `social.sanctionSevere` for a suspension or ban | Warn, mute, suspend, ban |
| DELETE | `/api/social/sanctions/:id` | `social.moderate` | Lift |
| POST | `/api/social/players/:playerId/reputation` | `social.reputation` | `{ delta, reason }` |
| GET | `/api/social/players` · `/players/:playerId` · `/players/:playerId/profile` | `social.moderate` | Search, player sheet, profile |
| GET | `/api/social/corporations` · `/:corporationId` · `/:corporationId/members` · `/:corporationId/subsidiaries` | same | Corporations |
| GET | `/api/social/politics` · `/:entityId` · `/:entityId/members` · `/:entityId/children` | same | Political entities |
| POST · PATCH · DELETE | `/api/social/corporations`, `/corporations/:corporationId` | `social.corporationWrite` | Create, edit, disband (as `svc-admin`) |
| POST | `/api/social/corporations/:corporationId/transfer` | same | Transfer the CEO |
| PATCH · DELETE | `/api/social/corporations/:corporationId/members/:playerId` | same | Change a member's rank, remove them |
| POST · PATCH · DELETE | `/api/social/politics`, `/politics/:entityId` | `social.politicsWrite` | Create, edit, disband (as `svc-admin`) |
| POST | `/api/social/politics/:entityId/transfer` | same | Transfer the head office |
| PUT | `/api/social/politics/:entityId/parent` | same | Attach to a higher-level entity, or detach (`parentId: null`) |

¹ `social.moderate` for a report at the `moderator` level, `social.reportsAdmin` at `admin`,
`social.reportsSupervisor` at `supervisor` (the panel's rule, ADR 0024 › Update).

## `economie`

Shown when `ECONOMIE_URL` is set. The dashboard calls its Admin API with the person's token;
everything else its Interne API **as `svc-admin`** (listed as `economie-wallets`), each route
opened by the capability role of `economie`'s README held by the person (ADR 0023 › Economie).
`:holder` is `players`, `npcs`, `corporations` or `politics`. Ledger ids (`int64`) are sent back
as strings.

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/economie/stats` | `economie.dashboard` | Money supply, volume, taxes, richest |
| GET | `/api/economie/wallets/:holder/:id` · `…/transactions` | `economie.walletRead`; `economie.politicsRead` for `politics` | A wallet or treasury, its ledger |
| POST | `/api/economie/wallets/:holder/:id/credit` · `…/debit` | `economie.walletCredit` / `economie.walletDebit`; `economie.politicsManage` for `politics` | `{ amount, type, reference, externalId }`; types split by direction (`code.ts` › `MOVEMENT_TYPES`) |
| POST | `/api/economie/politics/:id/mint` | `economie.moneyIssue` | Issue money into a country's or federation's treasury |
| GET · PUT | `/api/economie/politics/:id/settings` | `economie.politicsRead` / `economie.politicsManage` | Tax rates, minting policy and ceiling |
| POST | `/api/economie/politics/:id/taxes/assess` | `economie.politicsManage` | Book a tax assessment |
| GET · PUT | `/api/economie/corporations/:id/settings` | `economie.corporationRead` / `economie.corporationManage` | Internal tax on donations, donations allowed, fiscal home |
| PUT | `/api/economie/corporations/:id/affiliation` | `economie.corporationManage` | `{ politicalEntityId \| null }`: the fiscal home |

## `universesimulator` (Simulation)

Shown when `UNIVERSESIMULATOR_URL` is set ([ADR 0025](./adr/0025-universe-simulation-section.md)).
Every route calls its Admin API (`/api/admin/*`) **with the person's token**: `universesimulator`
checks the moderation role itself (reads `moderator`+, writes `admin` or `supervisor`); the panel
mirrors it with `simulation.view` (the whole section) and `simulation.manage` (the writes).
**Villages are the nodes** of the simulation (the service's ADR 0013): thresholds, flows, routes
and local prices are per village, a village's stock is the sum of its warehouses (cargo depots),
capacities are per warehouse. Inputs are validated with the pinned contract (and
`contracts/universesimulator/code.ts`) before any call (400 `VALIDATION_ERROR`); the service's
own refusals keep their status (403, 404, 409 `ORDER_CLOSED` / `TICK_RUNNING`; a 400 of its own,
such as a main warehouse of another village or `INVALID_REFERENCE` for an unknown id, comes back
as `400 UPSTREAM_REJECTED` with its message). Ids follow the contract's hex pattern (persistence
UUIDs have no RFC version bits). `?federation=` (optional) picks a federation; the first one by
default.

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/simulation/dashboard` | `simulation.view` | Tick state, treasury, open orders, missions on offer, villages below their threshold |
| GET | `/api/simulation/network?body=` | `simulation.view` | Villages (positions, summed stocks, their warehouses), routes and active legs between villages; plus `projection`, `projectionIssue`, `positions` (below) |
| GET | `/api/events?days&village` | `events.view` | What the villages live through now and up to 30 days ahead, whatever its kind: `{ kinds: [{ id, family, name, foreseen, plan }], events: [{ id, kind, villageId, from, to, villageHour, subject, planned, run }] }`, in unix seconds; `plan` says how one is planned and whether this person may |
| POST | `/api/events` | `events.plan` | Plans one: `{ villageId, kind, from? }`; the simulator refuses a kind above the person's role (403), or a moment too close to another (409) |
| DELETE | `/api/events/:id` | `events.plan` | Calls off a planned event (its `planned`) that has not begun, or stops one under way whose kind is `stoppable` |
| GET | `/api/events/machines?village&id` | `events.view` | The machines of the villages the game server listed in the last day: `{ machines: [{ id, villageId, kind, broken }] }` |
| GET | `/api/diagnostics` | signed in | Each game service: set, answering, and the routes the panel expects that it lacks |
| GET | `/api/simulation/game-map` | `simulation.view` | The game servers heard of (their zones, players) and the caves, as the game reports them |
| POST | `/api/events/players/:id/move` | `simulation.manage` | Moves a player or an NPC who is in the game: `{ planet, x, y, z }`, the direction from the planet's centre; the game takes it within seconds, or never after a minute |
| POST | `/api/events/machines/:id/break` | `events.plan` | Breaks that one down; 409 when its village has a broken one already |
| POST | `/api/events/dust-walls` | `events.plan` | Calls a wall of dust anywhere on the planet of the villages: `{ position: { x, y, z } }` in the body's frame; 409 where there is no air |
| POST | `/api/events/runs` | `events.plan` | Plays a scenario in a village: `{ villageId, name, events: [{ kind, from? }] }`, all planned or none; refused as one event is |
| DELETE | `/api/events/runs/:id` | `events.plan` | Calls off what has not begun of it, and what is under way and `stoppable` (the `run` of its events) |
| GET | `/api/events/scenarios` | `events.view` | `{ scenarios: [{ id, name, steps: [{ kind, after }] }] }`: `after` in seconds after the step before |
| POST | `/api/events/scenarios` | `events.plan` | Writes one, with kinds the person may plan |
| PUT, DELETE | `/api/events/scenarios/:id` | `events.plan` | Changes or deletes one made of kinds the person may plan |
| GET | `/api/events/missions` | `events.view` | `{ missions }`: those written by hand, on offer or taken |
| POST | `/api/events/missions` | `events.plan` | Offers players a mission: `{ issuerId, steps, title, text, players, hours, credits }`, one to five `steps` done in order (`{ kind: visit, villageId }`, `{ kind: deliver, villageId, resourceId, quantity }`, `{ kind: transport, fromVillageId, … }`), texts in `en` and `fr`, `credits` paid by who offers it |
| GET | `/api/events/missions/issuers` | `events.view` | `{ issuers: [{ id, name, type, nature }] }`: the powers, companies and villages which may offer one |
| GET | `/api/events/missions/issuers/:id` | `events.view` | `{ balance, funder }`: what it has, and the power which may fund it (`null` for the power itself) |
| POST | `/api/events/missions/issuers/:id/funds` | `events.plan` | `{ amount, requestId }`: the power sends it money it has, nothing is created; the same `requestId` moves it once |
| GET | `/api/players/online` | `persistence.read` | `{ players: [{ playerId, status }] }`: who is in game, `online` or `mission`; the others are offline |
| DELETE | `/api/events/missions/:id` | `events.plan` | Takes it back; its credits return to the treasury |
| GET | `/api/simulation/past?days&village` | `simulation.view` | The villages over the last days, at round instants: `{ stepMinutes, times, villages: [{ villageId, population, stocks: [{ resourceId, available }] }] }`; null where nothing was written down |
| GET | `/api/simulation/roads` | `simulation.view` | The roads of the game the active routes follow: `{ ways: [{ routeId, metres, line }] }`, `line` in `lat, lon…`; a route without one is left out; `ways: null` when nothing is known of the roads |
| GET | `/api/simulation/villages?entity` | `simulation.view` | Villages with their summed stocks and warehouse counts |
| GET | `/api/simulation/villages/:id` | `simulation.view` | A village: summed stocks, its warehouses with their own stocks (main marked), thresholds, flows, capacities, mineral sources, local prices, incoming legs |
| GET | `/api/simulation/villages/:id/forecast?try` | `simulation.view` | The village over the days to come: `{ levers, goods, current, tried }`. `try`: JSON `{ days?, settings?, deliveries? }` (`zPanelForecast`); nothing is saved |
| GET | `/api/simulation/warehouses/:id` | `simulation.view` | A warehouse: its village, stocks, capacities |
| GET | `/api/simulation/orders?status&kind&resource&village&limit&offset` | `simulation.view` | Supply orders with their legs, newest first; `village`: the path goes through it |
| GET | `/api/simulation/orders/:id` | `simulation.view` | One order |
| GET | `/api/simulation/prices` | `simulation.view` | Federation price index |
| GET | `/api/simulation/price-history?resource&from` | `simulation.view` | Index of a resource since `from` (24 h by default) |
| GET | `/api/simulation/local-prices?resource` | `simulation.view` | Buy / sell per village, largest spread first |
| GET | `/api/simulation/stock-history?village\|warehouse&resource&from` | `simulation.view` | Snapshots of a village (its warehouses summed, with its threshold and target) or of one warehouse; one of the two required |
| GET | `/api/simulation/incoming?village` | `simulation.view` | Active legs heading to a village |
| GET | `/api/simulation/mint-events?limit` | `simulation.view` | Money issued into the treasury |
| GET | `/api/simulation/resources` · `/entities` · `/simulation` | `simulation.view` | Catalogue, political entities, tick settings |
| GET | `/api/simulation/village-policies?village` · `/warehouse-capacities?village\|warehouse` | `simulation.view` | Thresholds per village, capacities per warehouse |
| POST | `/api/simulation/simulation/pause` · `/resume` · `/tick` | `simulation.manage` | Pause, resume, run a tick now |
| GET | `/api/simulation/villages/:id/life` | `simulation.view` | How a village lives, five reads of the population engine in one: its clock, posts, notables (200 at most, oldest first), the last 30 days of births, deaths, arrivals and departures, and its economy (`null` when switched off) |
| GET | `/api/simulation/villages/:id/crowd` | `simulation.view` | The crowd of a village as the game makes it of the simulator's figures, with the settings behind it. Its settings are saved with `PUT …/settings`, its inhabitants with `PUT …/:id` `{ population }` |
| PUT | `/api/simulation/villages/:id/posts/:post` | `simulation.manage` | `{ notableId }`: names who holds a post, `null` leaves it vacant → the village's posts. 400 for a child or someone from elsewhere |
| POST | `/api/simulation/orders/preview` · `/orders` | `simulation.manage` | A delivery by hand `{ resourceId, quantity, destinationVillageId, originVillageId? }`: the way it would go and what the treasury would pay, without ordering it; then ordering it (201). 409 `NO_ROUTE` when nobody can supply it |
| POST | `/api/simulation/orders/:id/cancel` | `simulation.manage` | 204; cancels its mission and releases its hold |
| PUT | `/api/simulation/villages/:id` | `simulation.manage` | `{ mainWarehouseId?, active? }`, at least one; the main warehouse must be one of the village's |
| PUT | `/api/simulation/villages/:id/settings` | `simulation.manage` | 204; `{ settings }`: settings of this village's economy, one at least (`zPanelVillageSettings`), saved in turn: a refusal stops there |
| PUT | `/api/simulation/village-policies` | `simulation.manage` | Upsert `{ villageId, resourceId, minThreshold, targetLevel }`: whole numbers, `0 ≤ minThreshold ≤ targetLevel` (`code.ts` › `zPanelVillagePolicy`) |
| PUT | `/api/simulation/village-policies/many` | `simulation.manage` | The same thresholds of one good in many villages, all or none: `{ villageIds, resourceId, minThreshold, targetLevel }` → `{ changed }` |
| DELETE | `/api/simulation/village-policies/:village/:resource` | `simulation.manage` | 204 |
| PUT | `/api/simulation/warehouse-capacities` | `simulation.manage` | Upsert `{ warehouseId, resourceId, capacity }`: whole units ≥ 0, or `null` for no limit (required) |
| DELETE | `/api/simulation/warehouse-capacities/:warehouse/:resource` | `simulation.manage` | 204 |
| POST | `/api/simulation/flows` | `simulation.manage` | 201; `{ villageId, resourceId, ratePerHour, source?, label? }`, negative rate = consumption, source `population` · `industry` · `manual` (default), label trimmed, 1–128 characters |
| PUT | `/api/simulation/flows/:id` | `simulation.manage` | `{ ratePerHour?, label? }`, at least one; `label: null` clears it |
| DELETE | `/api/simulation/flows/:id` | `simulation.manage` | 204 |
| GET | `/api/simulation/travel-routes` | `simulation.view` | The routes between villages, the planner's graph → `{ items }` (`auto: false`: written by an admin) |
| PUT | `/api/simulation/travel-routes` | `simulation.manage` | 201; `{ fromVillageId, toVillageId, distanceM, cost?, bidirectional?, active? }`, two different villages, `distanceM` > 0 (`code.ts` › `zPanelRoute`); the route is then out of the import's pruning |
| DELETE | `/api/simulation/travel-routes/:id` | `simulation.manage` | 204 |
| GET | `/api/simulation/mineral-sources` | `simulation.view` | Where each village mines → `{ items }`; `?village=<uuid>` for one village |
| PUT | `/api/simulation/mineral-sources` | `simulation.manage` | `{ villageId, resourceId, maxUnitsPerMission, remainingUnits }`: whole numbers, `maxUnitsPerMission` ≥ 1, `remainingUnits` ≥ 0 or `null` for a source without an end (`code.ts` › `zPanelMineralSource`); both values are written each time |
| POST | `/api/simulation/import` | `simulation.manage` | A world file (the service's `WorldFile`), passed whole: refused here only without `federation.code`, `.name` and `.planetInternalName` (`zPanelWorldFile`) → the service's import report (villages, warehouses, routes made and removed…) |

**Positions on the map.** `?body=<planet persistence UUID>` places each village's and each of
its warehouses' cached position (`x`, `y`, `z`, relative to the planet centre like any POI
standing on it) in the frame of that planet's map (`/api/bodies/:uuid/map`, ADR 0018):
`positions[]` holds `{ id, kind: village | warehouse, lat, lon, altitude, x, y }`, so a marker
lands where `/map/$uuid` draws the POI; `projection` names the body, its reference radius and
centre. The frame is the one the BFF keeps for that body (computed on its first map, by building
it if needed). Nothing is projected — `projection: null`, `positions: []`, the raw positions
left in `villages` — and `projectionIssue` says why: `noBody` (no `body` given),
`noPersistence` (`PERSISTENCE_URL` unset), `bodyNotFound`, `unreachable` (persistence failed),
`noFrame` (no positioned item on the body). One without a cached position is left out of
`positions`. The SPA passes the planet from the URL, or the persistence parent of the villages'
POIs when the person may read persistence.

## `npc` (NPCs)

Shown when `NPC_URL` is set ([ADR 0031](./adr/0031-npc-section.md), amended by
[ADR 0033](./adr/0033-npc-gateway-and-cluster-client.md)). One upstream, **the NPC gateway**
(`NPC_URL`, the `npc` service's Admin API `/api/admin/*`), **with the person's token**: it checks
the moderation role itself (reads `moderator`+, writes `admin` or `supervisor`, some
interventions `moderator`). Who the NPCs are, the global switch, events, moderation, gateway
tokens. How the NPCs live (adding them, roles, routines, villages, tasks, logs) is managed in
their client's studio, not through the BFF: `GET /api/panel` gives the cluster client's studio
as `npcStudioUrl` (`NPC_STUDIO_URL`, a public address; `null` unset) and the SPA links to it.

The panel mirrors the roles with `npc.see` (who the NPCs are and what they do now, the narration teams as well), `npc.view` (the whole section), `npc.moderate` (interventions)
and `npc.manage` (the writes). Inputs are validated with the pinned contract (and
`contracts/npc/code.ts`) before any call (400 `VALIDATION_ERROR`); the gateway's refusals keep
their status (403, 404, 409 — not in game —; a 400 of its own comes back as
`400 UPSTREAM_REJECTED` with its message). Event and audit ids are `int64`: sent as numbers.

| Method | Route | Permission | Upstream | Notes |
|--------|-------|------------|----------|-------|
| GET · PUT | `/api/npc/settings` | `npc.view` / `npc.manage` | gateway | Global switch (`npcsEnabled`) and counts |
| GET | `/api/npc/npcs?token&online&q&limit&offset` | `npc.see` | gateway | The gateway's page: each NPC, its token and live status |
| GET · PATCH · DELETE | `/api/npc/npcs/:id` | `npc.see` / `npc.manage` | gateway | The NPC and its live status; PATCH its names, planet, notes; DELETE 204 (Keycloak user and row) |
| POST | `/api/npc/npcs/bulk-delete` | `npc.manage` | gateway | `{ ids 1–1000 }`; `{ deleted, errors }` |
| POST | `/api/npc/npcs/:id/reset-credentials` | `npc.manage` | gateway | 204; a new random Keycloak password |
| GET | `/api/npc/npcs/:id/events?kind&before&limit` · `/api/npc/events?…` | `npc.view` | gateway | Key events, newest first |
| GET | `/api/npc/npcs/:id/moderation` · `/api/npc/remote-npcs` | `npc.view`; the connected ones: `npc.see` | gateway | Silence, quarantine, ban, client connection, the last 50 interventions; the NPCs connected now |
| GET | `/api/npc/npcs/:id/names` · `/api/npc/interventions?npc&kind&before&limit` | the names: `npc.see`; the interventions: `npc.view` | gateway | The names it had; every intervention on every NPC, the newest first |
| GET, POST | `/api/npc/speech-blocklist` · `/speech-blocklist/test` | `npc.view`; adding: `npc.manage` | gateway | The words and phrases (≤ 8 words) no NPC may say; would a text be refused? Adding `{ phrase }` is in force at once, 409 when listed |
| DELETE | `/api/npc/speech-blocklist/:id` | `npc.manage` | gateway | Allows it again → 204 |
| POST · DELETE | `/api/npc/npcs/:id/quiet` | `npc.moderate` | gateway | `{ durationS?, reason? }` (a moderator: 3600 s at most); DELETE lifts it |
| POST | `/api/npc/npcs/:id/move` · `/stop` | `npc.moderate` | gateway | `{ kind go_home·go_to_place·go_to_position, place_id?, position?, frame?, hold_s?, reason? }`; 409 when not in game |
| POST · DELETE | `/api/npc/npcs/:id/kick` · `/quarantine` · `/ban` | `npc.moderate` | gateway | `{ reason }` required; DELETE lifts quarantine and ban (an admin's) |
| GET · POST | `/api/npc/npcs/:id/remote/memories` · `/remote/forget` · `/remote/dialogue` | `npc.moderate` | gateway | Its client's memory (audited); forget one or all; a game master's dialogue (`yaml` and/or `open` + `player`) |
| POST | `/api/npc/remote-npcs/dialogue` | `npc.moderate` | gateway | One dialogue to many connected NPCs |
| GET · POST | `/api/npc/gateway-tokens` | `npc.view` / `npc.manage` | gateway | The tokens, their NPCs and connected count; POST `{ label, maxNpcs 1–500, vehicles, services }`, 201 with the `key` (shown once) |
| PATCH · DELETE | `/api/npc/gateway-tokens/:id` | `npc.manage` | gateway | Limit, vehicles, grants (its NPCs' channels close); DELETE with its NPCs |
| POST | `/api/npc/gateway-tokens/:id/rotate` | `npc.manage` | gateway | A new key, shown once |

The gateway's debug routes and Keycloak consistency report are not used by the panel.

## `law`

Shown when `LAW_URL` is set ([ADR 0034](./adr/0034-laws-section.md)). `law`'s Admin API
(`/api/admin/*`) **with the person's token**: it checks itself who writes laws (`narrator`) and who
puts them in force (`narration_lead`); `admin` and `supervisor` may do both. Its 422 (rules that do
not hold together) is passed on as `400 UPSTREAM_REJECTED`, with its message.

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/law/catalogue` | `law.write` | What a law can be made of: acts, what the game measures of each, detections, standing domains, highest fine. The form is drawn from it |
| GET | `/api/law/jurisdictions` | `law.write` | The governed places and their powers |
| GET · POST | `/api/law/laws?authorityId&lineId&limit&offset` | `law.write` | The laws in their last version, or every version of one (`lineId`); POST writes one, on trial or (leads) in force |
| GET | `/api/law/powers` | `law.write` | The powers of every level (commune, country, federation...), and how many places their laws reach |
| GET · POST | `/api/law/zones` | `law.write` | The zones laws can name, in metres from the middle of their village, and where one can be drawn; POST draws one (a public POI of the power) |
| PATCH · DELETE | `/api/law/zones/:id` | `law.write` | Moves or removes one drawn here; 403 when a law in force names it, without `narration_lead`; 409 on one of the game, or still named |
| GET | `/api/law/laws/findings` | `law.write` | What does not hold together among the laws that stand, by law |
| POST | `/api/law/laws/review` | `law.write` | The same for a law being written, beside those of every level; nothing is recorded |
| POST | `/api/law/laws/preview` | `law.write` | What rules come to for an example; nothing is recorded by `law` |
| GET · PATCH | `/api/law/laws/:id` | `law.write` | A version and the figures of its law; PATCH amends → the new version (new id). 403 on a law in force, or put in force, without `narration_lead`; 409 on a version already replaced |
| POST | `/api/law/laws/:id/repeal` | `law.write` | Ends it now; 403 on a law in force, likewise |
| GET | `/api/law/offences?playerId&authorityId&lineId&placeId&status&limit&offset` | `law.write` | The offences, newest first |
| POST | `/api/law/offences/:id/pardon` | `law.enforce` | Gives back the fine and the standing; 409 when nothing can be given back |
| GET · POST | `/api/law/authorizations?authorityId&code&holderId` | `law.write` / `law.enforce` | The authorizations; POST gives one to a person, a corporation, the citizens of a power, the holders of an office or every simulated citizen |
| POST | `/api/law/authorizations/:id/revoke` | `law.enforce` | Ends it now |

## Market (`/api/market`)

As `svc-admin`; mounted when `MARKET_URL` and its secret are set.

| Method | Path | Permission | What |
| --- | --- | --- | --- |
| GET | `/api/market` | `market.read` | Each good's offers and requests with the best prices, the trades that jammed, the last ones; at most 2 000 orders of each status are read, `complete: false` beyond |
| POST | `/api/market/trades/:id/settle` | `market.settle` | Moves what did not: the goods, then the money → the trade |

## Inventory (`/api/inventory`)

As `svc-admin` (ADR 0030); mounted when `INVENTORY_URL` and its secret are set.

| Method | Path | Permission | What |
| --- | --- | --- | --- |
| GET | `/api/inventory/holders/:type/:id` | `inventory.read` | What a holder (`player`, `npc`, `corporation`, `political`, `system`, `warehouse`) owns: its stacks, its first 50 unique goods and how many there are |

## `mission`

Shown when `MISSION_URL` and `svc-admin`'s secret are set (listed as `mission`): its README has
no Admin section, so its catalogue is read through its Interne API **as `svc-admin`**, for the
capability role of its README held by the person (ADR 0023 › Mission). One write: cancelling a
mission (ADR 0028).

| Method | Route | Permission | Notes |
|--------|-------|------------|-------|
| GET | `/api/mission/missions` | `mission.read` | Every mission, any status, newest first: `status`, `category`, `kind`, `limit` (1–100), `offset` → `{ missions, total, limit, offset }`. `q` (words in the title) and `sort` (`newest`, `oldest`, `title`, `rewardHigh`, `rewardLow`) are the BFF's: `mission` has neither, so the whole filtered catalogue is read (5 000 missions at most), searched and sorted here, and `total` is what was found |
| GET | `/api/mission/missions/:id` | `mission.read` | One mission whatever its visibility → `{ mission, objectives, assignments, players, group, chain, summary, places? }`; 404 if unknown. `places`: its objectives' POIs from `inventory` by id (`null`: unknown to `inventory`), for `inventory.read` (ADR 0026); left out without it, when `INVENTORY_URL` is unset or when `inventory` does not answer |
| GET | `/api/mission/players/:id/missions` | `mission.read` | What a player took, the newest first: `{ missions: [{ assignment, mission }], total, limit, offset }` (`limit` 1–50) |
| POST | `/api/mission/missions/:id/cancel` | `mission.write` | Cancels a mission and its active assignments, its escrow refunded → the mission; 404 if unknown, 409 (passed on) when completed. **409 `SIMULATION_MISSION`** for a mission of `universesimulator` (`scriptId` `usim:leg:…`), cancelled through its order (`POST /api/simulation/orders/:id/cancel`), never here |
| GET | `/api/mission/balance?days` | `mission.read` | How the missions of the last days (1–30, default 7) went: by status, by category, credits earned, and the rewards never paid. The 50 most recent completed missions in doubt are opened; `complete: false` beyond |
| POST | `/api/mission/missions/:id/settle` | `mission.settle` | `{ playerId }`: tries again to pay a reward earned → `{ settled }`; what was already paid is not paid twice |
