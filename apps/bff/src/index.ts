import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createAuth } from './auth/auth';
import { createOidcProvider } from './auth/oidc';
import { createServiceTokenSource } from './auth/serviceToken';
import { createEconomieClient } from './clients/economie';
import { createNpcClient } from './clients/npc';
import { createInventoryClient } from './clients/inventory';
import { createLawClient } from './clients/law';
import { createMarketClient } from './clients/market';
import { createMissionClient } from './clients/mission';
import { createSocialClient, registerStaffInSocial } from './clients/social';
import { createTerrainClient } from './clients/terrain';
import { createWeatherClient } from './clients/weather';
import { createUniversesimulatorClient } from './clients/universesimulator';
import { authEnv, loadEnv } from './env';
import { createDefinitionsService, SHARED_TTL_MS } from './services/definitions';
import { createJournal } from './services/journal';
import { createPostgres, migrate } from './storage/database';
import { databaseJournalStore } from './storage/journalStore';
import { databaseTeamStore } from './storage/teamStore';
import { createSeal } from './storage/seal';
import { databaseShelves } from './storage/shelf';

const env = loadEnv();
const { issuer, discoveryUrl, clientId, clientSecret, ...session } = authEnv(env);
const database = env.DATABASE_URL ? createPostgres(env.DATABASE_URL) : undefined;
// Fails the start when it cannot: Kubernetes tries again, the pods in place go on serving.
if (database) await migrate(database);
const shelves = database && databaseShelves(database, createSeal(clientSecret));
// One svc-admin token for every game service's internal API (ADR 0023).
const serviceToken = env.SVC_ADMIN_CLIENT_SECRET
  ? createServiceTokenSource({
      issuer,
      discoveryUrl,
      clientId: env.SVC_ADMIN_CLIENT_ID,
      clientSecret: env.SVC_ADMIN_CLIENT_SECRET,
    })
  : undefined;
const social = env.SOCIAL_URL
  ? createSocialClient({ baseUrl: env.SOCIAL_URL, timeoutMs: env.SERVICE_TIMEOUT_MS, serviceToken })
  : undefined;
const economie = env.ECONOMIE_URL
  ? createEconomieClient({
      baseUrl: env.ECONOMIE_URL,
      timeoutMs: env.SERVICE_TIMEOUT_MS,
      serviceToken,
    })
  : undefined;
const universesimulator = env.UNIVERSESIMULATOR_URL
  ? createUniversesimulatorClient({
      baseUrl: env.UNIVERSESIMULATOR_URL,
      timeoutMs: env.SERVICE_TIMEOUT_MS,
    })
  : undefined;
const npc = env.NPC_URL
  ? createNpcClient({ baseUrl: env.NPC_URL, timeoutMs: env.SERVICE_TIMEOUT_MS })
  : undefined;
const law = env.LAW_URL
  ? createLawClient({ baseUrl: env.LAW_URL, timeoutMs: env.SERVICE_TIMEOUT_MS })
  : undefined;
const mission = env.MISSION_URL
  ? createMissionClient({
      baseUrl: env.MISSION_URL,
      timeoutMs: env.SERVICE_TIMEOUT_MS,
      serviceToken,
    })
  : undefined;
const inventory = env.INVENTORY_URL
  ? createInventoryClient({
      baseUrl: env.INVENTORY_URL,
      timeoutMs: env.SERVICE_TIMEOUT_MS,
      serviceToken,
    })
  : undefined;
const market = env.MARKET_URL
  ? createMarketClient({
      baseUrl: env.MARKET_URL,
      timeoutMs: env.SERVICE_TIMEOUT_MS,
      serviceToken,
    })
  : undefined;
const app = createApp({
  environment: env.ENVIRONMENT,
  gameServerName: env.GAME_SERVER_NAME,
  serviceUrls: {
    social: env.SOCIAL_URL,
    economie: env.ECONOMIE_URL,
    universesimulator: env.UNIVERSESIMULATOR_URL,
    npc: env.NPC_URL,
    law: env.LAW_URL,
    weather: env.WEATHER_URL,
    mission: env.MISSION_URL,
    inventory: env.INVENTORY_URL,
    market: env.MARKET_URL,
  },
  persistenceUrl: env.PERSISTENCE_URL,
  social,
  economie,
  universesimulator,
  npc,
  law,
  mission,
  market,
  inventory,
  npcStudioUrl: env.NPC_STUDIO_URL,
  terrain: env.TERRAIN_URL
    ? createTerrainClient({
        baseUrl: env.TERRAIN_URL,
        channel: env.TERRAIN_CHANNEL,
        timeoutMs: env.SERVICE_TIMEOUT_MS,
      })
    : undefined,
  weather: env.WEATHER_URL
    ? createWeatherClient({ baseUrl: env.WEATHER_URL, timeoutMs: env.SERVICE_TIMEOUT_MS })
    : undefined,
  auth: createAuth({
    provider: createOidcProvider({ issuer, discoveryUrl, clientId, clientSecret }),
    clientId,
    ...session,
    ...(shelves ? { shelves } : {}),
    onSignIn: social && registerStaffInSocial(social),
  }),
  definitions: createDefinitionsService({
    repo: env.DEFINITIONS_REPO,
    path: env.DEFINITIONS_PATH,
    ref: env.DEFINITIONS_REF,
    ttlMs: env.DEFINITIONS_TTL_MS,
    githubToken: env.GITHUB_TOKEN,
    shared: shelves?.('definitions', { ttlMs: SHARED_TTL_MS }),
  }),
  persistenceTimeoutMs: env.PERSISTENCE_TIMEOUT_MS,
  readCacheTtlMs: env.READ_CACHE_TTL_MS,
  staticDir: env.STATIC_DIR,
  nebulaDir: env.NEBULA_DIR,
  ready: database && (() => database.query('SELECT 1')),
  journal: createJournal({
    ...(database ? { store: databaseJournalStore(database) } : {}),
    days: env.JOURNAL_DAYS,
  }),
  ...(database ? { team: databaseTeamStore(database) } : {}),
});

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`DyingStar Admin BFF listening on http://localhost:${info.port}`);
  console.log(`Environment: ${env.ENVIRONMENT}`);
  console.log(`Game server: ${env.GAME_SERVER_NAME}`);
  console.log(`Persistence: ${env.PERSISTENCE_URL ?? 'not configured (items hidden)'}`);
  console.log(`Social: ${env.SOCIAL_URL ?? 'not configured (moderation hidden)'}`);
  console.log(`Economie: ${env.ECONOMIE_URL ?? 'not configured (economy hidden)'}`);
  console.log(
    `Universesimulator: ${env.UNIVERSESIMULATOR_URL ?? 'not configured (simulation hidden)'}`,
  );
  console.log(`NPC service: ${env.NPC_URL ?? 'not configured (NPCs hidden)'}`);
  console.log(`Law: ${env.LAW_URL ?? 'not configured (laws hidden)'}`);
  console.log(`NPC studio: ${env.NPC_STUDIO_URL ?? 'not configured (no links to it)'}`);
  console.log(`Weather: ${env.WEATHER_URL ?? 'not configured (no weather in Nebula)'}`);
  console.log(
    `Terrain: ${env.TERRAIN_URL ? `${env.TERRAIN_URL} (${env.TERRAIN_CHANNEL})` : 'not configured (plain bodies)'}`,
  );
  console.log(
    `Mission: ${env.MISSION_URL ?? 'not configured'}${mission && !mission.readsCatalogue ? ' (hidden: no SVC_ADMIN_CLIENT_SECRET)' : mission ? '' : ' (missions hidden)'}`,
  );
  console.log(
    `Inventory: ${env.INVENTORY_URL ?? 'not configured'}${inventory && !inventory.readsPois ? ' (POIs not named: no SVC_ADMIN_CLIENT_SECRET)' : inventory ? '' : ' (POIs not named)'}`,
  );
  console.log(
    `Organisation management: ${social?.manages ? env.SVC_ADMIN_CLIENT_ID : 'off (no SVC_ADMIN_CLIENT_SECRET)'}`,
  );
  console.log(
    `Sessions and journal: ${database ? 'database' : 'in memory (one process, lost on restart)'}`,
  );
  console.log(`Keycloak: ${issuer} (client ${clientId})`);
});

/** What is being answered is finished before leaving, so an update cuts nobody off. */
let leaving = false;
const leave = () => {
  if (leaving) return;
  leaving = true;
  server.close(() => {
    void Promise.resolve(database?.close()).finally(() => process.exit(0));
  });
  if ('closeIdleConnections' in server) server.closeIdleConnections();
};
process.on('SIGTERM', leave);
process.on('SIGINT', leave);
