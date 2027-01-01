# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Golden rule — Git

- **Never commit, amend, tag or push on your own.** The maintainer creates every commit.
- Exception granted by the maintainer: commits are allowed **only on the working branches
  `feature/manage-persistence`, `feature/missions` and `feat/nebula`** (the latter from 2026-10-23, on top of
  `origin/develop`, for a PR the maintainer opens once satisfied), under the maintainer's git
  identity. Granted too on `feat/nebula` (2026-12-29): each finished, checked step. Never on any other branch, never amend, never push.
- **Nebula has no such rule** (maintainer, 2027-01-01): work on Nebula (`apps/nebula` and what it
  needs) may be committed on any of its branches, without asking. Still never amend, never push.
- Never add `Co-Authored-By` or any AI attribution to commits or PR descriptions.
- **PR descriptions follow the organisation's template** (`DyingStar-game/.github` ›
  `.github/PULL_REQUEST_TEMPLATE.md`, which `gh pr create --body-file` does not apply): fill it,
  never hand-roll the body. `## Description`: one line, then a `### <topic> (ADR nnnn)` section
  per topic, bullets with a **bold lead**, a `### Other`, and whether `make check` passes (model:
  `DyingStar-game/launcher` PR #44). `## Changelog`: the admin panel is not a component of the
  player-facing changelog (maintainer, 2026-10-23: staff only, not in `components.json`), so its
  `CHANGELOG_EN` / `CHANGELOG_FR` blocks are deleted, as ADR 0001 of `DyingStar-game/changelog`
  says for "no player-visible change"; the skill `changelog-entry` (plugin
  `changelog@dyingstar`, `.claude/settings.json`) holds those rules. Keep the description
  current on each push; `gh pr edit` fails here (Projects classic deprecation): update it with
  `gh api -X PATCH repos/DyingStar-game/adminpanel/pulls/<n> -F body=@<file>`.
- Allowed otherwise: creating/switching branches and read-only commands (`git status`, `git diff`,
  `git log`).

## Commands — always go through the Makefile

Run everything through `make` (Docker / podman, pinned Node and pnpm); do not call `pnpm`,
`node` or `docker compose` directly on the host.

| Need | Command |
|------|---------|
| Start the dev container | `make up` (then `make down` to stop), with the local Keycloak on :8080 |
| Same, signed in to the back team's minikube Keycloak | `make up K8S=1` (their stack running, see `docker/keycloak/README.md`) |
| Install dependencies | `make install` |
| Any pnpm command | `make pnpm <cmd>` — flags go through `ARGS`, e.g. `make pnpm add zod ARGS="--filter @dyingstar-admin/web"` |
| Dev servers (Vite :5173 + BFF :3000) | `make pnpm dev` |
| Test data in minikube's `social` and `economie` (after each reset) | `make seed-social` (`make up K8S=1`, realm synced; replays skipped); `make reset-social` empties `social` first, `make reset-mission` `mission` |
| Minikube's `universesimulator` (empty otherwise) | `make seed-simulation` (SandBox's villages copied into minikube's persistence, the ARES world `docker/minikube/universesimulator/world-ares.json` imported, a tick; rerun-safe); `make reset-simulation` empties it (and its warehouses in `inventory`) first |
| Re-pin the game services' OpenAPI, regenerate their Zod schemas | `make contracts-update` (one service: `SERVICE=mission`) |
| Bring back what Nebula takes from the game's files (buildings, villages, rocks, body colours, wall of dust) | `make game-sync` (`CHECK=1` only says what changed; `GAME=` its folder) |
| Checks before committing | `make check` (format, lint, typecheck, test, format check); commit only when it passes |
| Testers profile (build + serve on :3000) | `make start` / `make stop` |
| Production image | `make image` |
| Logs, shell, status | `make logs`, `make shell`, `make status` |
| Add a shadcn/ui primitive | `make pnpm ARGS="--filter @dyingstar-admin/web exec shadcn add <name>"`, then replace `from "cn"` by `from "@/lib/cn"` (lint enforces it) |

`make help` lists every target.

## Repository layout

- `apps/web` — Vite + React SPA (TanStack Router / Query, Zustand, react-i18next, Tailwind,
  shadcn/ui). Components follow atomic design in `src/components/{ui,atoms,molecules,organisms,templates}`
  and `src/pages`; import rules are enforced by ESLint (ADR 0014).
- `apps/nebula` — Nebula (ADR 0035): the universe as a map one acts on, over the panel's own screens.
  Reuses `apps/web` (`@/…`; its own code is `~/…`). A new panel route must be given to a subject in
  `src/lib/subjects.ts`: `parity.test.ts` fails otherwise.
- `apps/bff` — Hono BFF; the only component holding internal URLs. Serves the built SPA in production.
- `packages/schemas` — shared Zod schemas (persistence contract, BFF API, permissions).
- `packages/contracts` — the game services' pinned OpenAPI (`social`, `economie`,
  `universesimulator`, `npc`, `mission`, `inventory`) and their generated Zod schemas;
  `packages/testing` — fixtures and MSW mocks (persistence and the same services).
- `docker/` — compose file (`app`, `dev` services) and `Dockerfile.prod`.

## Conventions

- Commit messages: Conventional Commits with the step as scope (`feat(bff): …`).
- An id on screen goes through `molecules/IdLabel` (short, whole in its title, copy button) or,
  when it is a way to a page, `molecules/EntityLink` (persistence references: `UuidLink`): never a
  bare `shortId`.
- TypeScript strict; code, comments and contributor docs in English; UI strings in both `en` and
  `fr` (`apps/web/src/i18n/locales/`).
- Tests next to the code (Vitest, Testing Library, MSW) — ADR 0013.
- Persistence test server: my own direct calls (curl, scripts) are **GET only**; the app itself
  does write. See "Data sources" below.

## Where we are

**Lot 2 (sign-in, game services) is in progress: read
[`docs/lot-2-plan.md`](./docs/lot-2-plan.md) first** (status, "where to resume", local setup),
then the ADR index. Questions to the back team: [`docs/back-team-questions.md`](./docs/back-team-questions.md)
(stable numbers; a new one takes the next, an answered one moves to its Answered section). Done: sign-in, `social` (moderation,
players, report actions, organisations read and managed), one game server per panel, `economie`
reading (O.1), settings (O.2: corporations, political taxes, assessments) and money movements
(O.3: credit, debit, mint), `mission`'s catalogue (O.4) and a mission's page (O.5, checked live on
minikube), cancelling a mission (ADR 0028), crates (ADR 0029). **Next: `inventory`**, then
`market`, same pattern. Much was not tried live yet: the plan says what. Lot 1 (persistence items) is done:
[`docs/lot-1-plan.md`](./docs/lot-1-plan.md).
Contributor docs: `ONBOARDING.md`, `ARCHITECTURE.md`, `docs/bff-api.md` (keep them in step when
routes, services or the setup change).

## Sign-in (Keycloak, ADR 0023)

Every page and `/api/*` route needs a session; the BFF is the OIDC client. Locally the panel signs
in to **our compose Keycloak** (default) or to **the back team's minikube Keycloak**
(`make up K8S=1`); shared Keycloaks never redirect to localhost. Test users: `docker/keycloak/README.md`.
**Our compose Keycloak is temporary**: ADR 0023 › Local development lists the three conditions
to remove it — raise them whenever auth, local dev or the services integration changes.

## Data sources — look at the real data first

Check shapes against live data rather than guessing (**GET only**, never POST / PUT / DELETE):

- **Persistence test server**: base URL in [`.env.sample`](./.env.sample) (`PERSISTENCE_URL`,
  today `http://46.231.240.213:31001`). Routes: `GET /items?page=1&page_size=50` with exact
  filters `parent_id` (roots: `parent_id=`), `object_type`, `scenename` (`page_size` up to
  10000); `GET /items/{uuid}`. Example: `curl -s "$URL/items?object_type=vehicle&page=1&page_size=5"`.
  SandBox (the planet most things stand on): `c0379c08-1d5b-4ca2-8876-230908141b68`.
- **Contract**: [persistence OpenAPI](https://github.com/DyingStar-game/services/blob/develop/persistence/openapi.yaml)
  (copy in `docs/design/persistence/uploads/`). It has no history: only the current state.
- **Object type definitions**: `*_def.json` in
  [`DyingStar-game/horizonserver` › `ds_genericprops/props`](https://github.com/DyingStar-game/horizonserver/tree/develop/ds_genericprops/props)
  (`object_type` = file name without `_def`). The BFF reads them from GitHub; a snapshot,
  `apps/bff/src/definitions/fallback.json`, serves when GitHub is down (ADR 0006).
  **When `definitions/github-sync.test.ts` fails** (GitHub's definitions differ from the
  snapshot; skipped when GitHub does not answer):
  1. Read its diff: types added / removed, then properties changed per type.
  2. Look at what the admin does with them and tell the maintainer before changing anything:
     a new type may want a profile (`lib/profiles/`), a colour (`lib/objectTypes.ts`), a map
     shape (`STRUCTURE_TYPES` in `lib/bodyMap.ts`), labels; a removed or renamed property may
     break a profile, a schematic path (`lib/schematics/`) or a fixture.
  3. `make definitions-update` rewrites the snapshot from GitHub (with the source commit), then
     `make check` passes again; commit the snapshot with the adaptations.
- **The game changed: bringing the panel up to date.** In this order, telling the maintainer what
  each step found before adapting anything:
  1. `make definitions-update`, `make contracts-update`, `make game-sync`: object types, services,
     the game's files. Each only rewrites generated files, and says or shows what changed.
  2. A step of `game-sync` that stops means the game does the thing another way: read the file it
     names, adapt the step (`apps/nebula/scripts/`) and the code that uses it.
  3. `make check`, then look at the map: the globe, a village from close, the weather.
- **Project dev wiki — the main documentation**: <https://developer.dyingstar-game.com/>
  (public, read with WebFetch or `curl`). What it says is the project's reference (game design,
  worldbuilding, systems): **consult it without hesitating** before guessing a game rule, a
  value or a name, and say when the data disagrees with it. For instance every celestial body
  (radius, gravity, day, moons), e.g.
  [Tarsis III = SandBox](https://developer.dyingstar-game.com/docs/project/GDD/worldbuilding/5_01_geographie/system_tarsis/tarsis_III/);
  the admin keeps those facts in `apps/web/src/lib/bodies.ts`, matched on the body's scene
  (`tarsis_3.tscn` → `tarsis_III/`, `tarsis_3_1.tscn` → its first moon, linked to its section
  anchor); persistence has none.
- **Game services** (`social`, `economie`…): their README in
  [`DyingStar-game/services`](https://github.com/DyingStar-game/services/tree/develop) is the
  reference, **section by section** (see Extension points › Game service); their OpenAPI
  sometimes differs from their code (`social` twice): read `src/services/` and
  `src/routes/` before writing a mock, and follow the code. On minikube they answer on
  `http://services.dyingstar.local/<service>` (`/api/health` without a token).
- **Through the BFF** (dev servers running, with a session cookie):
  `curl -b "ds_admin_session=…" localhost:3000/api/items?page=1&page_size=5` — also GET only.

## Domain facts

- Positions are relative to the parent; items on a planet are relative to its **centre**
  (≈ 6,361.6 km for SandBox). Rotations are Godot Euler angles, **order YXZ**, radians
  (`packages/schemas/src/geometry.ts`, checked against live data). Latitude / longitude as in
  game: pole on +Y, longitude 0 on +X growing towards +Z; in-game altitude is above the wiki
  radius (SandBox's ground ≈ 4 km above its 6,356 km).
- Persistence `POST` and `PUT` are upserts; `DELETE` always answers 204 and does not notify the
  game. The BFF adds 409 on create, merge-on-save, and refuses unknown types (ADR 0009, 0015).
- The game saves an item about **every 60 s** by design: the admin cannot be more live than that.
  Player positions do not reach persistence yet (players sit at their apartment slot): a
  persistence bug the back team is fixing; the map and the move arrow will show them as is.
- Vehicle keys are snake_case since 2026-10-03: `components.slot_fl` … `slot_rr` are component
  compartments (not wheels), `seats.seat_driver` / `seat_passenger` hold a player UUID or `""`,
  `doors` has `front_l_door`, `front_r_door` and the compartment hatches `hatch_fl` … `hatch_rr`.

## Extension points

Views adapt to the data through declarative files, validated with Zod at load time:

- **Type profile — per `object_type`** ([ADR 0008](./docs/adr/0008-combined-navigation-type-aware-views.md)),
  `apps/web/src/lib/profiles/<type>.ts`, registered in `lib/profiles/index.ts`: table columns,
  headline facts, labelled relations, renderers (`namedMap`, `inlineList`, `angle`, `size`,
  `orbitalSamples`, `goods` — what a crate holds, ADR 0029), children order, spawn distance / height, map flags (`map.body`,
  `map.hidden`). Fields: `lib/profiles/schema.ts`.
- **Scene schematic — per model `scenename`** ([ADR 0016](./docs/adr/0016-scene-schematics.md)),
  a top-view drawing of one model bound to live data (the truck, the crates). To add one:
  1. Look at real items of that model first (`GET /items?scenename=…`) to get the paths.
  2. Create `apps/web/src/lib/schematics/<model>.ts` on the model of `truck.ts`: exact
     `scenename` (or a `*` pattern within one path segment), grid `size`, then `shapes`
     (`body`, `cargo` — with `contents` (the children it carries) or `goods` (the item's own
     load, a crate's `content`, ADR 0029), `battery` — a charge bar in kWh, `celestial` — a planet, moon or star from its wiki facts), `seats`, `bays` (with an optional access `hatch`, drawn like a door),
     `lights` (a lens on the body's edge, a small cone when its boolean is true),
     `doors` (a door hinges at its front end and swings out on its side of the drawing) and
     `readouts` (`gauge`, `toggle`, `value`, `energy`). Component kinds and tiers (engine,
     battery capacity, engine power) are in `lib/schematics/components.ts`. Fields:
     `lib/schematics/schema.ts`; extend this closed vocabulary only when a model needs it.
  3. Register it in `lib/schematics/index.ts` and add its labels under `schematic.labels.*` in
     `en.ts` and `fr.ts`.
  4. `lib/schematics/schematics.test.ts` checks the paths against a sample item: add a fixture
     with the real shape in `packages/testing/src/fixtures.ts` if the model is not a truck.

The generic organism `SchematicCard` draws any schematic on the object page; nothing else to
wire.

- **Objective schematic — per `mission` objective kind** ([ADR 0026](./docs/adr/0026-mission-objective-schematics.md)),
  `apps/web/src/lib/objectiveSchematics/<kind>.ts`, registered in its `index.ts`: the kind's
  `places` (POI paths in `params` and their role `pickup` / `dropoff` / `target`), `good`,
  `player`, `pooled`, `loaded` (a path in `state`) and how its `progress` reads; then its
  "what to do" sentence in `en.ts` and `fr.ts` (`missions.objectiveKinds.<kind>.instruction`),
  following the kind's code in `mission`'s `src/kinds/objectives/`. A test checks each file
  against a fixture objective of its kind (`packages/testing`, `missionMock.ts`). The POIs are
  named from `inventory` by the BFF for who holds `inventory:read`; `MissionObjectives` draws
  every objective, and `MissionPlacesMap` puts the places of every objective on one map
  ([ADR 0027](./docs/adr/0027-mission-places-map.md), `lib/places.ts` › `missionPlaces`), among
  the planet's fixed landmarks (`LANDMARK_TYPES`) for who reads persistence.

- **Game service — per service** ([ADR 0024](./docs/adr/0024-game-services-social-first.md)),
  `social`, `economie` and `mission` being the models: pin its OpenAPI in `packages/contracts`
  (`SERVICES` and its branch in `SOURCE_REFS`, `src/services.ts`, its entry in
  `openapi-ts.config.ts` and `package.json` exports, `make contracts-update`; a GitHub sync test
  alerts on drift), a client in
  `apps/bff/src/clients/<service>.ts` on the shared `clients/upstream.ts` (timeouts, errors,
  `svc-admin`), curated routes `/api/<service>/…` guarded by a permission
  (`packages/schemas/src/permissions.ts`), its URL (`<SERVICE>_URL`, listed in `GET /api/panel`
  › `services`), an MSW mock in `packages/testing` checked against the contract and following
  the service's code, then its SPA section (shown when configured and allowed).
  **Rights follow the service's README, section by section** (ADR 0023, maintainer's rule):
  - *Admin* sections (`/api/admin/*`): the person's token, with a moderation role
    (`moderator` < `admin` < `supervisor`), which the service checks itself;
  - *Interne* sections (`/api/internal/*`): service accounts only, so the BFF calls as
    `svc-admin` (one token for every service, `SVC_ADMIN_CLIENT_SECRET`), and the panel opens
    the action to **the person holding the README's "Rôle requis"** as a client role on
    `dyingstar-admin` (`social:corporation:write`, `economie:wallet:read`…);
  - player and member routes are not used. Never send through `svc-admin` an action the
    README gives an Admin route; add the new client roles to `docker/keycloak/*.json` and the
    rights table of ADR 0023.
  - **Role names come from the README, never invented**: copy them from its « Rôle requis »
    column and check them in the service's `src/middleware/auth.ts`. `economie`'s reference:
    <https://github.com/DyingStar-game/services/tree/develop/economie> (its README, section by
    section); `social`'s: the same repository's `social/`. Cite the README (and its commit) in
    ADR 0023 when adding rights.

## Checking in a browser

Visible changes are checked against the dev servers (`make pnpm dev`) with Playwright in a
container, scripts kept in the session scratchpad, **failing if any non-GET request is sent**:

```sh
docker run --rm --network host -v "$SCRATCH":/out mcr.microsoft.com/playwright:v1.63.0-noble \
  sh -c "cd /tmp && npm i -s playwright@1.63.0 >/dev/null 2>&1 && cp /out/check.mjs . && node check.mjs"
```

The script opens `http://localhost:5173/...`, records `page.on('request')` methods other than GET
and page errors, and writes screenshots to `/out`.

## ADRs are binding — follow them to the letter

An **accepted ADR is a rule, not a suggestion**. Passing lint is **not** proof of compliance:
lint only checks part of them.

1. **Before coding in an area, reread every ADR governing it** and list its rules:
   - SPA, components, pages: [0010](./docs/adr/0010-frontend-stack.md) (stack: Zustand, Zod,
     TanStack Query / Router, **React Hook Form + Zod for forms**),
     [0014](./docs/adr/0014-atomic-design-shadcn.md) (atomic levels, **pages = templates +
     data**, business rendering in molecules / organisms, **TanStack Table for tables**, reuse
     before creating, **a test next to each component**),
     [0020](./docs/adr/0020-visual-identity-first-panel.md) (look: column headers in spaced
     capitals, monospace for technical values only, sizes from the scale);
   - tests: [0013](./docs/adr/0013-testing-strategy.md) (mocks built from the contract and real
     data); BFF: [0011](./docs/adr/0011-bff-hono.md), [0023](./docs/adr/0023-keycloak-authentication.md),
     [0024](./docs/adr/0024-game-services-social-first.md); per feature: its own ADR.
2. **Before saying a step is done**, go through that list rule by rule, then `make check`.
3. A rule that cannot be followed is **raised with the maintainer**, never skipped silently.
4. `apps/web/src/conventions.test.ts` (run by `make check`) enforces the rules lint cannot:
   tests next to components, templates in pages, helpers out of `components/`, TanStack Table,
   React Hook Form, text sizes. **Fix the code, never the test**; its debt lists (left by lot 1)
   may only shrink.

## Way of working

- Analyse the need before coding. Significant decisions are recorded as ADRs in
  [`docs/adr/`](./docs/adr/) (`Proposed` → `Accepted` before implementation).
- The lot 1 plan is in [`docs/lot-1-plan.md`](./docs/lot-1-plan.md).
