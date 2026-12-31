# Architecture — DyingStar Admin Panel

How the panel is built and how it talks to the game. The **why** of each choice is in the
[ADRs](./docs/adr/); this page is the map. French: [docs/fr/ARCHITECTURE.md](./docs/fr/ARCHITECTURE.md).

## Place in the DyingStar platform

One panel serves **one environment** (pre-production, production…), with that environment's
Keycloak and its **one game server** (ADR 0023, 0024). The game services it manages are the back
team's, deployed from their [`kubernetes`](https://github.com/DyingStar-game/kubernetes)
repository:

| Service | What the panel does with it | Setting |
|---------|-----------------------------|---------|
| `persistence` | Items of the universe (planets, buildings, vehicles, players…): browse, edit, create, duplicate, delete, import; the Exploration section's discovered places and their names (ADR 0032) | `PERSISTENCE_URL` |
| `social` | Moderation (reports, sanctions, reputation), players, organisations; telling a discoverer the decision on their place name (ADR 0032; needs `svc-admin`) | `SOCIAL_URL` |
| `economie` | Economy dashboard, wallets and treasuries, settings and taxes, money movements | `ECONOMIE_URL` |
| `universesimulator` | Simulation of a federation's economy by village: overview and controls, network map, village stocks and warehouses, thresholds, capacities and flows, supply orders and missions, prices, treasury (ADR 0025) | `UNIVERSESIMULATOR_URL` |
| `npc` | NPCs, from the NPC gateway: global switch, who they are, live status, events, moderation (silence, move, sanctions, memory, a game master's dialogue), gateway tokens (ADR 0031, 0033) | `NPC_URL` |
| NPC studio | Not called: the cluster NPC client's studio, where how its NPCs live is managed (adding them, roles, routines, villages, tasks, logs); the NPCs section links to it, the same Keycloak signing the person in (ADR 0033) | `NPC_STUDIO_URL` (public) |
| `law` | Laws of the powers: writing them (form drawn from the service's catalogue), trying them, putting them in force, their history and figures; offences and pardons; authorizations (ADR 0034) | `LAW_URL` |
| `mission` | The mission catalogue, every status, a mission's page and cancelling one (ADR 0026–0028; needs `svc-admin`) | `MISSION_URL` |
| `inventory` | The names of a mission's places, its POIs (ADR 0026); a discoverer's POI renamed with the approved name (ADR 0032; needs `svc-admin`) | `INVENTORY_URL` |
| Tile service | The heights, rock zones and roads the game streams its ground from, relayed for the ground of Nebula's bodies; read only (ADR 0035) | `TERRAIN_URL`, `TERRAIN_CHANNEL` |
| Keycloak | Sign-in and roles; the `svc-admin` service account for the services' internal APIs | `OIDC_*`, `SVC_ADMIN_*` |
| GitHub | Object type definitions (`*_def.json` of `horizonserver`), with a bundled fallback | `DEFINITIONS_*` |

A service left unset is hidden: its routes answer 404 and the SPA does not show its module.

## BFF principle

The browser only talks to the **BFF** (`apps/bff`, Hono). The BFF is the only component holding
the services' internal URLs, the OIDC client and `svc-admin`'s secret; in production it also
serves the built SPA, so the panel is **one image, one port** (3000).

```
┌─────────┐  /auth/*, /api/*   ┌─────────────────────────────┐
│ Browser │ ─────────────────► │ BFF (Hono, Node 24)         │
│  (SPA)  │  session cookie    │  session, permissions,      │
└─────────┘                    │  validation, merge-on-save  │
                               └──┬──────┬──────┬──────┬─────┘
                                  │      │      │      │
                      persistence ◄┘      │      │      └► Keycloak (OIDC, svc-admin)
                      (REST /items)       │      │
                                 social ◄─┘      └─► economie, universesimulator, npc, mission, inventory
                       person's token: Admin API · svc-admin: Interne API
```

- **Sign-in** (ADR 0023): the BFF is a confidential OIDC client (authorization code + PKCE).
  Sessions live in the BFF's database (ADR 0036), the browser holds an opaque `ds_admin_session` cookie;
  tokens are refreshed by the BFF and never reach the browser.
- **Permissions**: the person's Keycloak roles (realm roles and client roles on
  `dyingstar-admin`) give panel permissions (`packages/schemas/src/permissions.ts`). The BFF
  checks them on every route; the SPA only hides what the person may not do.
- **Calling a game service** follows its README section by section: *Admin* routes with the
  person's token (the service checks `moderator` < `admin` < `supervisor` itself and logs the
  actor); *Interne* routes as `svc-admin`, opened in the panel by the README's capability role
  held by the person. Each write to a service is recorded on stdout (who, route, status).
- **Persistence** has no authentication and upserts on `POST` / `PUT`: the BFF adds a 409 on
  create, a field-level merge on save (409 when the game changed the same key meanwhile),
  refuses unknown object types and coalesces identical reads (ADR 0009, 0015).
- **Live** is polling (ADR 0009): the open item every 5 s, lists every 5 s, counts every 15 s,
  an NPC on screen and its log lines every 3 s (ADR 0031).
  The game saves an item about every 60 s, so the panel cannot be fresher than that.

Every route, with its permission: [docs/bff-api.md](./docs/bff-api.md).

## Repository layout

```
.
├── apps/
│   ├── web/                  # Vite + React SPA
│   │   └── src/
│   │       ├── components/   # ui (shadcn) → atoms → molecules → organisms → templates
│   │       ├── pages/        # templates + data (ADR 0014)
│   │       ├── routes/       # TanStack Router file routes
│   │       ├── hooks/        # TanStack Query reads and writes, session, permissions
│   │       ├── lib/          # helpers, profiles/ (per type), schematics/ (per model)
│   │       ├── stores/       # Zustand: preferences, explorer, import draft
│   │       └── i18n/locales/ # en.ts, fr.ts
│   └── bff/                  # Hono BFF
│       └── src/
│           ├── auth/         # OIDC, sessions, permission guards, svc-admin token
│           ├── clients/      # persistence, social, economie, universesimulator, npc, mission, inventory (upstream.ts)
│           ├── services/     # items (merge, checks, duplicate, map), definitions
│           ├── routes/       # items, bodies, exploration, social, economie, universesimulator (/api/simulation), npc, mission
│           └── definitions/  # fallback.json (definitions snapshot)
├── packages/
│   ├── schemas/              # Zod: persistence contract, BFF API, permissions, geometry
│   ├── contracts/            # game services' pinned OpenAPI and generated Zod
│   └── testing/              # fixtures and MSW mocks (persistence, social, economie, universesimulator, npc, mission, inventory)
├── docker/                   # compose (dev, app, keycloak), Dockerfile.prod, keycloak/
├── docs/                     # adr/, design/, fr/, lot plans, bff-api.md
└── Makefile                  # every command (Docker or Podman, pinned Node and pnpm)
```

## Frontend

- **Stack** (ADR 0010): React, Vite, TypeScript strict, Tailwind, TanStack Router / Query /
  Table, Zustand, React Hook Form + Zod, React Flow, react-i18next (English and French).
- **Components** (ADR 0014): atomic design on top of shadcn/ui; ESLint enforces the import
  levels, `apps/web/src/conventions.test.ts` the rules lint cannot (a test next to each
  component, pages made of templates, TanStack Table, React Hook Form, text sizes).
- **Look** (ADR 0020): the first DyingStar panel's (dark, gold accent, Poppins and JetBrains
  Mono).
- **Views adapt to the data** through declarative files validated with Zod: a profile per
  `object_type` (`lib/profiles/`, ADR 0008), a schematic per model `scenename`
  (`lib/schematics/`, ADR 0016). How to add one: [CLAUDE.md](./CLAUDE.md) › Extension points.
- **Persistence views**: explorer (tree, table per type, inspector), object page, orbit graph
  (ADR 0008), planetary map (ADR 0018), import (ADR 0004, 0019).
- **Service views**: moderation, players, organisations, economy, simulation, NPCs, laws; shown when the service is
  listed by `GET /api/panel` and the person may see them.
- **Nebula** (`apps/nebula`, ADR 0035): the same panel as a game map, under `/nebula/`. The map is
  the page; the panel's own routes open over it in a drawer. It imports the panel's code (`@/…`,
  its own is `~/…`), never the other way round.

## Tests

Vitest, Testing Library and MSW, next to the code (ADR 0013). The SPA's tests run the **real
BFF in-process** against MSW mocks of the services, built from their contract and real data
(`packages/testing`). Sync tests warn when GitHub's definitions or a service's OpenAPI drift
from the pinned copies. `make check` runs everything.

## Local and production

- **Development**: `make up` (our compose Keycloak on :8080, pre-production persistence) or
  `make up K8S=1` (the back team's minikube: their Keycloak, `social`, `economie`), then
  `make pnpm dev` (Vite :5173 proxying to the BFF :3000). [ONBOARDING.md](./ONBOARDING.md).
- **Testers**: `make start` builds and serves the panel on :3000.
- **Production image**: `make image` (`docker/Dockerfile.prod`); configured by the variables of
  [`.env.sample`](./.env.sample), its two secrets from a secret store (README › Secrets of a
  deployment).
- **On the team's servers**: like the game services, the image is pushed to Harbor by the CI and
  installed from the back team's `kubernetes` repository (a chart per service, deployed by
  ArgoCD), which holds the panel's settings, secrets and public address. The previous panel's
  `deploy/` folder was removed (2026-10-09).
  - **CI** (`.github/workflows/`, same reusable `_build-push.yaml` as the services): a pull
    request builds the image without pushing; a push on `develop` pushes
    `harbor.dyingstar-game.space/dyingstar/dyingstar-admin:develop` and restarts the
    pre-production deployment; a `vX.Y.Z` tag pushes `:vX.Y.Z` and `:latest`. Repository secrets:
    `HARBOR_USERNAME`, `HARBOR_PASSWORD`, `KUBERNETES_REPO_TOKEN`.
  - **Chart** `dyingstar-admin` in `kubernetes`: pre-production on
    `https://admin-preprod.dyingstar-game.space`, minikube on `http://admin.dyingstar.local`;
    the Keycloak client `dyingstar-admin` and its roles live in its `keycloak-managed/`.
