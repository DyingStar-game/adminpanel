import { z } from 'zod';
import {
  zCancelEventResponse,
  zCancelOrderResponse,
  zCreateOrderAdminResponse,
  zPreviewOrderResponse,
  type OrderInput,
  zChangeScenarioResponse,
  zCreateScenarioResponse,
  zDeleteScenarioResponse,
  zListScenariosResponse,
  zPlayEventsResponse,
  zStopEventsResponse,
  zCreateFlowResponse,
  zDeleteFlowResponse,
  zDeleteTravelRouteResponse,
  zDeleteVillagePolicyResponse,
  zDeleteWarehouseCapacityResponse,
  zForceTickResponse,
  zForecastVillageResponse,
  zGetDashboardResponse,
  zGetEventsResponse,
  zListVillageMachinesResponse,
  zGetIncomingResponse,
  zGetLocalPricesResponse,
  zGetOrderResponse,
  zGetPriceHistoryResponse,
  zGetSimulationResponse,
  zGetStockHistoryResponse,
  zGetPastResponse,
  zGetRoadsResponse,
  zGetVillageResponse,
  zGetWarehouseResponse,
  zImportWorldResponse,
  zListEntitiesResponse,
  zListMineralSourcesResponse,
  zListDoingsResponse,
  zListMintEventsResponse,
  zListOrdersResponse,
  zListPricesResponse,
  zRefiningNetwork,
  zResourceCatalogue,
  zListTravelRoutesResponse,
  zListVillagePoliciesResponse,
  zListVillagesResponse,
  zListWarehouseCapacitiesResponse,
  zPauseSimulationResponse,
  zPlanEventResponse,
  zGetPopulationEconomyResponse,
  zGetPopulationHistoryResponse,
  zGetPopulationResponse,
  zGetVillagePopulationResponse,
  zListNotablesResponse,
  zListPostsResponse,
  zPutPopulationSettingResponse,
  zPutPostHolderResponse,
  zResumeSimulationResponse,
  zUpdateFlowResponse,
  zUpdateVillageResponse,
  zUpsertMineralSourceResponse,
  zUpsertTravelRouteResponse,
  zUpsertVillagePolicyResponse,
  zUpsertWarehouseCapacityResponse,
  type MovePlayer,
  zGameMap,
  type NewDustWall,
  type NewEvent,
  type NewRun,
  type NewScenario,
  type PanelFlow,
  type PanelFlowChange,
  type PanelForecast,
  type PanelMineralSource,
  type PanelPostHolder,
  type PanelRoute,
  type PanelVillagePolicy,
  type PanelVillageUpdate,
  type PanelWarehouseCapacity,
  type PanelWorldFile,
  zFundIssuerResponse,
  zGetIssuerPurseResponse,
  zListIssuersResponse,
  zListWrittenMissionsResponse,
  zSetManyVillagePoliciesResponse,
  zWithdrawWrittenMissionResponse,
  type ManyPolicies,
  type NewFunding,
  type NewWrittenMission,
} from '@dyingstar-admin/contracts/universesimulator';
import { createUpstream, type Query } from './upstream';

export interface UniversesimulatorClientOptions {
  /** `universesimulator`'s base URL, without `/api` (e.g. `http://universesimulator:9600`). */
  baseUrl: string;
  timeoutMs: number;
}

/**
 * HTTP client for `universesimulator` (contract pinned in
 * `@dyingstar-admin/contracts/universesimulator`, ADR 0025). The panel uses its Admin API only
 * (`/api/admin/*`), always with the person's token: `universesimulator` checks the moderation
 * role itself (reads `moderator`+, writes `admin` or `supervisor`). Its read routes (villages,
 * warehouses, resources, entities, prices, orders) are served under `/api/admin` too. Villages
 * are the nodes of the simulation; a warehouse is a depot of a village (its ADR 0013).
 */
export function createUniversesimulatorClient({
  baseUrl,
  timeoutMs,
}: UniversesimulatorClientOptions) {
  const { call, get } = createUpstream({ name: 'Universesimulator', baseUrl, timeoutMs });
  const admin = (path: string) => `/admin${path}`;
  const id = (value: string) => encodeURIComponent(value);
  type Token = string | undefined;

  return {
    /** Tick state, treasury, open orders, active missions, villages below their threshold. */
    dashboard: (token: Token, query: Query) =>
      get(token, admin('/dashboard'), zGetDashboardResponse, query),
    /** Villages (positions, aggregated stocks, warehouses), routes, active legs. */
    network: (token: Token, query: Query) => get(token, admin('/network'), zRefiningNetwork, query),
    /** What the villages live through now and in the days to come. */
    events: (token: Token, query: Query) => get(token, admin('/events'), zGetEventsResponse, query),
    planEvent: (token: Token, body: NewEvent) =>
      call('POST', token, admin('/events'), zPlanEventResponse, { body }),
    machines: (token: Token, query: Query) =>
      get(token, admin('/machines'), zListVillageMachinesResponse, query),
    breakMachine: (token: Token, machineId: string) =>
      call('POST', token, admin(`/machines/${id(machineId)}/break`), z.unknown()),
    gameMap: (token: Token) => get(token, admin('/game-map'), zGameMap),
    movePlayer: (token: Token, playerId: string, body: MovePlayer) =>
      call('POST', token, admin(`/players/${id(playerId)}/move`), z.unknown(), { body }),
    callDustWall: (token: Token, body: NewDustWall) =>
      call('POST', token, admin('/dust-walls'), z.unknown(), { body }),
    cancelEvent: (token: Token, eventId: string) =>
      call('DELETE', token, admin(`/events/${id(eventId)}`), zCancelEventResponse),
    playEvents: (token: Token, body: NewRun) =>
      call('POST', token, admin('/event-runs'), zPlayEventsResponse, { body }),
    stopEvents: (token: Token, runId: string) =>
      call('DELETE', token, admin(`/event-runs/${id(runId)}`), zStopEventsResponse),
    writtenMissions: (token: Token) =>
      get(token, admin('/written-missions'), zListWrittenMissionsResponse),
    writeMission: (token: Token, body: NewWrittenMission) =>
      call('POST', token, admin('/written-missions'), z.unknown(), { body }),
    missionIssuers: (token: Token) =>
      get(token, admin('/written-missions/issuers'), zListIssuersResponse),
    issuerPurse: (token: Token, issuerId: string) =>
      get(token, admin(`/written-missions/issuers/${id(issuerId)}`), zGetIssuerPurseResponse),
    /** Its power sends it money it has: nothing is created. */
    fundIssuer: (token: Token, issuerId: string, body: NewFunding) =>
      call(
        'POST',
        token,
        admin(`/written-missions/issuers/${id(issuerId)}/funds`),
        zFundIssuerResponse,
        { body },
      ),
    withdrawMission: (token: Token, missionId: string) =>
      call(
        'DELETE',
        token,
        admin(`/written-missions/${id(missionId)}`),
        zWithdrawWrittenMissionResponse,
      ),
    scenarios: (token: Token) => get(token, admin('/scenarios'), zListScenariosResponse),
    createScenario: (token: Token, body: NewScenario) =>
      call('POST', token, admin('/scenarios'), zCreateScenarioResponse, { body }),
    changeScenario: (token: Token, scenarioId: string, body: NewScenario) =>
      call('PUT', token, admin(`/scenarios/${id(scenarioId)}`), zChangeScenarioResponse, { body }),
    deleteScenario: (token: Token, scenarioId: string) =>
      call('DELETE', token, admin(`/scenarios/${id(scenarioId)}`), zDeleteScenarioResponse),
    /** The villages over the last days, at round instants. */
    past: (token: Token, query: Query) => get(token, admin('/past'), zGetPastResponse, query),
    /** The road of the game each active route follows; `ways: null` when none are known. */
    roads: (token: Token) => get(token, admin('/roads'), zGetRoadsResponse),
    /** Villages with their aggregated stocks and warehouse counts. */
    villages: (token: Token, query: Query) =>
      get(token, admin('/villages'), zListVillagesResponse, query),
    /** A village: aggregated stocks, its warehouses' own stocks, policies, flows, capacities… */
    village: (token: Token, villageId: string) =>
      get(token, admin(`/villages/${id(villageId)}`), zGetVillageResponse),
    /** A warehouse's live stocks and capacities. */
    warehouse: (token: Token, warehouseId: string) =>
      get(token, admin(`/warehouses/${id(warehouseId)}`), zGetWarehouseResponse),
    /** Supply orders with their legs, newest first. */
    orders: (token: Token, query: Query) =>
      get(token, admin('/orders'), zListOrdersResponse, query),
    order: (token: Token, orderId: string) =>
      get(token, admin(`/orders/${id(orderId)}`), zGetOrderResponse),
    /** Federation price indices. */
    prices: (token: Token, query: Query) =>
      get(token, admin('/prices'), zListPricesResponse, query),
    priceHistory: (token: Token, query: Query) =>
      get(token, admin('/price-history'), zGetPriceHistoryResponse, query),
    /** Buy and sell prices per village, largest spread first. */
    localPrices: (token: Token, query: Query) =>
      get(token, admin('/local-prices'), zGetLocalPricesResponse, query),
    /** History of a village (sum of its warehouses) or of one warehouse. */
    stockHistory: (token: Token, query: Query) =>
      get(token, admin('/stock-history'), zGetStockHistoryResponse, query),
    /** Active legs heading to a village. */
    incoming: (token: Token, query: Query) =>
      get(token, admin('/incoming'), zGetIncomingResponse, query),
    /** What players sold, delivered, damaged and repaired, the latest first. */
    doings: (token: Token, query: Query) =>
      get(token, admin('/doings'), zListDoingsResponse, query),
    mintEvents: (token: Token, query: Query) =>
      get(token, admin('/mint-events'), zListMintEventsResponse, query),
    resources: (token: Token) => get(token, admin('/resources'), zResourceCatalogue),
    /** Political entities mirrored from `social` (a village is a commune). */
    entities: (token: Token, query: Query) =>
      get(token, admin('/entities'), zListEntitiesResponse, query),
    /** Tick state and settings (enabled, tick period, time scale, external mode). */
    simulation: (token: Token) => get(token, admin('/simulation'), zGetSimulationResponse),
    /** Runs a tick now, even when paused; 409 while one is running. */
    tick: (token: Token) => call('POST', token, admin('/simulation/tick'), zForceTickResponse),
    pause: (token: Token) =>
      call('POST', token, admin('/simulation/pause'), zPauseSimulationResponse),
    resume: (token: Token) =>
      call('POST', token, admin('/simulation/resume'), zResumeSimulationResponse),
    /** What a delivery would be and cost, without ordering it. */
    previewOrder: (token: Token, body: OrderInput) =>
      call('POST', token, admin('/orders/preview'), zPreviewOrderResponse, { body }),
    createOrder: (token: Token, body: OrderInput) =>
      call('POST', token, admin('/orders'), zCreateOrderAdminResponse, { body }),
    /** Cancels the published mission, releases the hold, closes the order; 409 once closed. */
    cancelOrder: (token: Token, orderId: string) =>
      call('POST', token, admin(`/orders/${id(orderId)}/cancel`), zCancelOrderResponse),
    // Configuration (ADR 0025 › Configuration): villages, their policies and flows, warehouses'
    // capacities.
    /** Sets a village's main warehouse (one of its own) or whether it is simulated. */
    updateVillage: (token: Token, villageId: string, body: PanelVillageUpdate) =>
      call('PUT', token, admin(`/villages/${id(villageId)}`), zUpdateVillageResponse, { body }),
    /** Thresholds and target levels per village and resource. */
    villagePolicies: (token: Token, query: Query) =>
      get(token, admin('/village-policies'), zListVillagePoliciesResponse, query),
    /** The village over the days to come, with what is tried beside it: reads, saves nothing. */
    forecast: (token: Token, villageId: string, body: PanelForecast) =>
      call('POST', token, admin(`/villages/${id(villageId)}/forecast`), zForecastVillageResponse, {
        body,
      }),
    /** The population engine: its clock and its neutral settings. */
    population: (token: Token) => get(token, admin('/population'), zGetPopulationResponse),
    /** Ages and comings and goings, by village and day, latest first. */
    populationHistory: (token: Token, query: Query) =>
      get(token, admin('/population/history'), zGetPopulationHistoryResponse, query),
    /** What the crowds earned and spent. */
    populationEconomy: (token: Token, query: Query) =>
      get(token, admin('/population/economy'), zGetPopulationEconomyResponse, query),
    /** The people it follows one by one, oldest first. */
    notables: (token: Token, query: Query) =>
      get(token, admin('/population/notables'), zListNotablesResponse, query),
    posts: (token: Token, query: Query) =>
      get(token, admin('/population/posts'), zListPostsResponse, query),
    /** The figures the game reads to draw a village's crowd. */
    villageFacts: (token: Token, villageId: string) =>
      get(token, `/villages/${id(villageId)}/population`, zGetVillagePopulationResponse),
    /** Names who holds a post; null leaves it vacant, for the village's own rule to fill. */
    namePost: (token: Token, villageId: string, post: string, body: PanelPostHolder) =>
      call(
        'PUT',
        token,
        admin(`/villages/${id(villageId)}/posts/${id(post)}`),
        zPutPostHolderResponse,
        { body },
      ),
    /** One setting of one village's economy, over those of its type and of the planet. */
    saveVillageSetting: (token: Token, villageId: string, key: string, value: number) =>
      call('PUT', token, admin('/population/settings'), zPutPopulationSettingResponse, {
        body: { scope: 'village', scopeKey: villageId, key, value },
      }),
    saveVillagePolicy: (token: Token, body: PanelVillagePolicy) =>
      call('PUT', token, admin('/village-policies'), zUpsertVillagePolicyResponse, { body }),
    /** The same thresholds of one good in many villages, all or none. */
    saveManyPolicies: (token: Token, body: ManyPolicies) =>
      call('PUT', token, admin('/village-policies/many'), zSetManyVillagePoliciesResponse, {
        body,
      }),
    deleteVillagePolicy: (token: Token, villageId: string, resourceId: string) =>
      call(
        'DELETE',
        token,
        admin(`/village-policies/${id(villageId)}/${id(resourceId)}`),
        zDeleteVillagePolicyResponse,
      ),
    /** Capacities (and initial stocks) per warehouse and resource. */
    warehouseCapacities: (token: Token, query: Query) =>
      get(token, admin('/warehouse-capacities'), zListWarehouseCapacitiesResponse, query),
    saveWarehouseCapacity: (token: Token, body: PanelWarehouseCapacity) =>
      call('PUT', token, admin('/warehouse-capacities'), zUpsertWarehouseCapacityResponse, {
        body,
      }),
    deleteWarehouseCapacity: (token: Token, warehouseId: string, resourceId: string) =>
      call(
        'DELETE',
        token,
        admin(`/warehouse-capacities/${id(warehouseId)}/${id(resourceId)}`),
        zDeleteWarehouseCapacityResponse,
      ),
    /** Adds a production (positive rate) or consumption (negative) per game hour to a village. */
    createFlow: (token: Token, body: PanelFlow) =>
      call('POST', token, admin('/flows'), zCreateFlowResponse, { body }),
    updateFlow: (token: Token, flowId: string, body: PanelFlowChange) =>
      call('PUT', token, admin(`/flows/${id(flowId)}`), zUpdateFlowResponse, { body }),
    deleteFlow: (token: Token, flowId: string) =>
      call('DELETE', token, admin(`/flows/${id(flowId)}`), zDeleteFlowResponse),
    /** The routes between villages: the planner's graph (no route, no transport ordered). */
    routes: (token: Token, query: Query) =>
      get(token, admin('/travel-routes'), zListTravelRoutesResponse, query),
    /** Writes a route between two villages; it then stays out of the import's pruning. */
    saveRoute: (token: Token, body: PanelRoute) =>
      call('PUT', token, admin('/travel-routes'), zUpsertTravelRouteResponse, { body }),
    deleteRoute: (token: Token, routeId: string) =>
      call('DELETE', token, admin(`/travel-routes/${id(routeId)}`), zDeleteTravelRouteResponse),
    /** Where each village mines: what is left, and the most one mining order asks for. */
    mineralSources: (token: Token, query: Query) =>
      get(token, admin('/mineral-sources'), zListMineralSourcesResponse, query),
    saveMineralSource: (token: Token, body: PanelMineralSource) =>
      call('PUT', token, admin('/mineral-sources'), zUpsertMineralSourceResponse, {
        // `null` (no end) is a field left out for the service; it writes NULL then.
        body: { ...body, remainingUnits: body.remainingUnits ?? undefined },
      }),
    /** Imports a world file and keeps it for the tick's replay; answers what it made. */
    importWorld: (token: Token, body: PanelWorldFile) =>
      call('POST', token, admin('/import'), zImportWorldResponse, { body }),
  };
}

export type UniversesimulatorClient = ReturnType<typeof createUniversesimulatorClient>;
