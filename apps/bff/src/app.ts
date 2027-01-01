import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import {
  ALL_PERMISSIONS,
  ErrorCode,
  type HealthResponse,
  type MeResponse,
  type PanelResponse,
} from '@dyingstar-admin/schemas';
import {
  requirePermission,
  requirePersistencePermission,
  type Auth,
  type SessionContext,
} from './auth/auth';
import type { EconomieClient } from './clients/economie';
import type { InventoryClient } from './clients/inventory';
import type { LawClient } from './clients/law';
import type { MarketClient } from './clients/market';
import type { MissionClient } from './clients/mission';
import type { SocialClient } from './clients/social';
import type { NpcClient } from './clients/npc';
import type { TerrainClient } from './clients/terrain';
import type { WeatherClient } from './clients/weather';
import type { UniversesimulatorClient } from './clients/universesimulator';
import { createPersistenceClient } from './clients/persistence';
import { ApiError } from './lib/errors';
import { withPersistence } from './middleware/persistence';
import { bodiesRoutes } from './routes/bodies';
import { auditWrites, type AuditEntry } from './lib/audit';
import { economieRoutes } from './routes/economie';
import { explorationRoutes } from './routes/exploration';
import { journalRoutes } from './routes/journal';
import { teamRoutes } from './routes/team';
import { inventoryRoutes } from './routes/inventory';
import { itemsRoutes } from './routes/items';
import { npcRoutes } from './routes/npc';
import { lawRoutes } from './routes/law';
import { marketRoutes } from './routes/market';
import { missionRoutes } from './routes/mission';
import { socialRoutes } from './routes/social';
import { terrainRoutes } from './routes/terrain';
import { weatherRoutes } from './routes/weather';
import { eventsRoutes } from './routes/events';
import { universesimulatorRoutes } from './routes/universesimulator';
import type { DefinitionsService } from './services/definitions';
import { createItemsService } from './services/items';
import { createJournal, type Journal } from './services/journal';
import { memoryTeamStore, type TeamStore } from './storage/teamStore';
import { refuseStale } from './lib/stale';
import { diagnose, type ServiceUrls } from './services/diagnostics';

export const VERSION = '0.1.0';

/** `/api/me` when the BFF runs without authentication. */
const NO_AUTH_ME: MeResponse = {
  user: null,
  roles: [],
  permissions: ALL_PERMISSIONS,
  access: true,
};

export interface AppOptions {
  /**
   * Keycloak sign-in (ADR 0023). `false` runs without authentication: tests only, `index.ts`
   * always passes one.
   */
  auth: Auth | false;
  /** Environment this panel serves, with its Keycloak and its game server (ADR 0023). */
  environment?: string;
  /** The game server of this environment, shown in the top bar. */
  gameServerName?: string;
  /** Where each game service is, for the diagnostics; one without an address is not set. */
  serviceUrls?: ServiceUrls;
  /**
   * Persistence of this game server (ADR 0024); unset, the item routes answer 404 and the SPA
   * hides persistence.
   */
  persistenceUrl?: string | undefined;
  /** `social` of this environment (ADR 0024); unset, its routes answer 404 and the SPA hides it. */
  social?: SocialClient | undefined;
  /** `economie` of this environment (ADR 0024); unset, its routes answer 404 and the SPA hides it. */
  economie?: EconomieClient | undefined;
  /**
   * `universesimulator` of this environment (ADR 0025); unset, its routes answer 404 and the SPA
   * hides the simulation.
   */
  universesimulator?: UniversesimulatorClient | undefined;
  /**
   * The `npc` service of this environment (ADR 0031); unset, its routes answer 404 and the SPA
   * hides the NPCs.
   */
  npc?: NpcClient | undefined;
  /** The `law` service of this environment (ADR 0034); unset, its routes answer 404. */
  law?: LawClient | undefined;
  /**
   * `mission` of this environment (ADR 0024); without it or without `svc-admin`, its routes
   * answer 404 and the SPA hides it.
   */
  mission?: MissionClient | undefined;
  /** `market` of this environment, likewise. */
  market?: MarketClient | undefined;
  /**
   * `inventory` of this environment (ADR 0026): the POIs named on a mission's page, a
   * discoverer's POI renamed (ADR 0032); without it or without `svc-admin`, the objectives show
   * POI ids and the POI keeps its name.
   */
  inventory?: InventoryClient | undefined;
  /**
   * The cluster NPC client's studio, its public address (ADR 0033): how the NPCs it plays live is
   * managed there; the SPA links to it. Unset: no links.
   */
  npcStudioUrl?: string | undefined;
  /** The heights the game publishes, for Nebula's bodies (ADR 0035); unset, there are none. */
  terrain?: TerrainClient | undefined;
  /** The game's weather, likewise. */
  weather?: WeatherClient | undefined;
  definitions: DefinitionsService;
  persistenceTimeoutMs?: number;
  readCacheTtlMs?: number;
  /** When set, the built SPA is served from this directory with an `index.html` fallback. */
  staticDir?: string | undefined;
  /** When set, the built Nebula is served from it under `/nebula/`, likewise (ADR 0035). */
  nebulaDir?: string | undefined;
  /** Where the record of writes to the game services goes (tests); stdout by default. */
  audit?: ((entry: AuditEntry) => void) | undefined;
  /** Rejects when this pod cannot serve (its database), for `/health?deep=1`. */
  ready?: (() => Promise<unknown>) | undefined;
  /** What the staff changed, for the staff (ADR 0035); in memory by default. */
  journal?: Journal | undefined;
  /** Who is there, and the notes left on the map (ADR 0037); in memory by default. */
  team?: TeamStore | undefined;
}

/** Builds the BFF application. Kept separate from the server so tests can call `app.request()`. */
/** A service that takes longer to answer a probe counts as not answering it. */
const DIAGNOSTIC_TIMEOUT_MS = 5000;

export function createApp({
  auth,
  environment = 'testing',
  gameServerName = 'Game server',
  serviceUrls = {},
  persistenceUrl,
  social,
  economie,
  universesimulator,
  npc,
  law,
  mission,
  market,
  inventory,
  npcStudioUrl,
  terrain,
  weather,
  definitions,
  persistenceTimeoutMs = 5000,
  readCacheTtlMs = 500,
  staticDir,
  nebulaDir,
  audit,
  ready,
  journal = createJournal(),
  team = memoryTeamStore(),
}: AppOptions) {
  const items =
    persistenceUrl &&
    createItemsService({
      client: createPersistenceClient({ baseUrl: persistenceUrl, timeoutMs: persistenceTimeoutMs }),
      definitions,
      readCacheTtlMs,
    });

  const app = new Hono();

  app.onError((error, c) => {
    if (error instanceof ApiError) return c.json(error.toBody(), error.status);
    console.error(error);
    return c.json({ error: ErrorCode.internal, message: 'Unexpected error' }, 500);
  });

  // Alone, only that the process answers: a database away for a moment restarts nothing.
  app.get('/health', async (c) => {
    if (c.req.query('deep')) await ready?.();
    return c.json<HealthResponse>({ status: 'ok', version: VERSION });
  });

  if (auth) {
    app.route('/auth', auth.routes);
    app.use('/api/*', auth.guard);
  }

  const api = new Hono<SessionContext>()
    .use(refuseStale(journal))
    .get('/me', (c) => c.json<MeResponse>(auth ? auth.me(c.var.session) : NO_AUTH_ME))
    .get('/panel', (c) =>
      c.json<PanelResponse>({
        environment,
        gameServerName,
        // Game services this panel manages (ADR 0024): the SPA shows their modules.
        services: [
          ...(items ? ['persistence'] : []),
          ...(social ? ['social'] : []),
          // Organisation management, through `svc-admin` (ADR 0023 › Social — management).
          ...(social?.manages ? ['social-management'] : []),
          ...(economie ? ['economie'] : []),
          // Wallets, through `svc-admin` (ADR 0023 › Economie).
          ...(economie?.readsWallets ? ['economie-wallets'] : []),
          ...(universesimulator ? ['universesimulator'] : []),
          ...(npc ? ['npc'] : []),
          ...(law ? ['law'] : []),
          ...(weather ? ['weather'] : []),
          // Its catalogue is its internal API only: nothing to show without `svc-admin`.
          ...(mission?.readsCatalogue ? ['mission'] : []),
          ...(market?.reads ? ['market'] : []),
          // Its POIs, read through `svc-admin` too (ADR 0026).
          ...(inventory?.readsPois ? ['inventory'] : []),
        ],
        // The cluster NPC client's studio, linked from the NPCs section (ADR 0033).
        npcStudioUrl: npc && npcStudioUrl ? npcStudioUrl.replace(/\/+$/, '') : null,
      }),
    )
    .get('/diagnostics', async (c) =>
      c.json(await diagnose(serviceUrls, c.var.session?.tokens.accessToken, DIAGNOSTIC_TIMEOUT_MS)),
    )
    .get('/definitions', async (c) => c.json(await definitions.list()))
    .get('/definitions/:type', async (c) => {
      const definition = await definitions.get(c.req.param('type'));
      if (!definition) {
        throw new ApiError(404, ErrorCode.notFound, `Unknown object type ${c.req.param('type')}`);
      }
      return c.json(definition);
    })
    .route('/journal', journalRoutes(journal))
    .route('/team', teamRoutes(team, journal))
    .route('/terrain', terrainRoutes(terrain));
  if (items) {
    const persistence = withPersistence(items, definitions);
    api.use('/items/*', auditWrites('persistence', audit, journal));
    api.use('/items/*', requirePersistencePermission, persistence);
    api.use('/items', requirePersistencePermission, persistence);
    api.route('/items', itemsRoutes);
    api.use('/bodies/*', requirePersistencePermission, persistence);
    api.route('/bodies', bodiesRoutes);
    // Names of discovered places (ADR 0032): persistence's `discovery` items, the discoverer told
    // through `social` and their POI renamed in `inventory` when those are set.
    api.use(
      '/exploration/*',
      auditWrites('persistence', audit, journal),
      requirePermission('persistence.read'),
    );
    api.route('/exploration', explorationRoutes(items, { social, inventory }));
  }
  if (social) {
    api.use(
      '/social/*',
      auditWrites('social', audit, journal),
      requirePermission('social.moderate'),
    );
    api.route('/social', socialRoutes(social));
    // For whoever sees the players on the map, moderator or not: a status, nothing else of them.
    api.get('/players/online', requirePermission('persistence.read'), async (c) =>
      c.json(await social.online()),
    );
  }
  if (economie) {
    api.use('/economie/*', auditWrites('economie', audit, journal));
    api.route('/economie', economieRoutes(economie));
  }
  if (universesimulator) {
    // The user's token on its Admin API; persistence (when set) places the warehouses on the map.
    api.use(
      '/simulation/*',
      auditWrites('universesimulator', audit, journal),
      requirePermission('simulation.view'),
    );
    api.route('/simulation', universesimulatorRoutes(universesimulator, items || undefined));
    api.use(
      '/events/*',
      auditWrites('universesimulator', audit, journal),
      requirePermission('events.view'),
    );
    api.route('/events', eventsRoutes(universesimulator));
  }
  if (npc) {
    // The user's token on the gateway's Admin API (ADR 0031); the cluster client's token on
    // its API, behind the same permissions (ADR 0033).
    api.use('/npc/*', auditWrites('npc', audit, journal), requirePermission('npc.see'));
    api.route('/npc', npcRoutes(npc));
  }
  if (weather) {
    // A reading of the service; the walls of dust an admin calls are the game's own objects.
    api.use(
      '/weather/*',
      auditWrites('persistence', audit, journal),
      requirePermission('persistence.read'),
    );
    api.route('/weather', weatherRoutes(weather, items || undefined));
  }
  if (law) {
    // The user's token on its Admin API (ADR 0034).
    api.use('/law/*', auditWrites('law', audit, journal), requirePermission('law.write'));
    api.route('/law', lawRoutes(law));
  }
  if (inventory?.readsPois) {
    api.use('/inventory/*', requirePermission('inventory.read'));
    api.route('/inventory', inventoryRoutes(inventory));
  }
  if (mission?.readsCatalogue) {
    api.use('/mission/*', auditWrites('mission', audit, journal));
    api.route('/mission', missionRoutes(mission, inventory));
  }
  if (market?.reads) {
    api.use('/market/*', auditWrites('market', audit, journal), requirePermission('market.read'));
    api.route('/market', marketRoutes(market));
  }
  app.route('/api', api);
  // Registered after the API routes and before the SPA fallback, so unknown API paths never
  // return index.html.
  app.all('/api/*', (c) =>
    c.json({ error: ErrorCode.notFound, message: 'Unknown API route' }, 404),
  );

  if (nebulaDir) {
    // Its assets are asked under its own address; the folder does not hold that prefix.
    const rewriteRequestPath = (path: string) => path.replace(/^\/nebula/, '');
    app.get('/nebula', (c) => c.redirect('/nebula/'));
    app.use('/nebula/*', serveStatic({ root: nebulaDir, rewriteRequestPath }));
    app.get('/nebula/*', serveStatic({ root: nebulaDir, path: 'index.html' }));
  }
  if (staticDir) {
    app.use('/*', serveStatic({ root: staticDir }));
    app.get('/*', serveStatic({ root: staticDir, path: 'index.html' }));
  }

  return app;
}
