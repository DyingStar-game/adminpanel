import { z } from 'zod';
import {
  zFlowInput,
  zForecastInput,
  zGetStockHistoryQuery,
  zMineralSourceInput,
  zNotable,
  zOrderInput,
  zPopulationDay,
  zPutPostHolderBody,
  zTravelRouteInput,
  zUpdateFlowBody,
  zUuid,
  zVillageLever,
  zVillagePost,
  zVillagePolicy,
  zVillageUpdate,
  zWarehouseCapacityInput,
} from './generated/zod.gen';

/**
 * What the panel sends to `universesimulator`'s configuration writes (ADR 0025), stricter than
 * its OpenAPI where its code is (`src/routes/admin.rs`, read 2026-10-12): villages are the nodes
 * of the simulation (the service's ADR 0013), thresholds and flows are per village, capacities
 * per warehouse. Hand-written, kept apart from the generated files.
 */

/** Why a village policy is refused, by field (message codes the SPA translates). */
export const POLICY_ISSUES = {
  targetBelowThreshold: 'targetBelowThreshold',
} as const;
export type PolicyIssue = keyof typeof POLICY_ISSUES;

/** `upsert_policy`: `0 ≤ minThreshold ≤ targetLevel`, else 400. Empty when coherent. */
export function policyIssues(policy: {
  minThreshold: number;
  targetLevel: number;
}): { path: 'targetLevel'; issue: PolicyIssue }[] {
  return policy.targetLevel < policy.minThreshold
    ? [{ path: 'targetLevel', issue: 'targetBelowThreshold' }]
    : [];
}

/** A village policy as the panel upserts it (`PUT /api/admin/village-policies`). */
export const zPanelVillagePolicy = zVillagePolicy.strict().superRefine((policy, ctx) => {
  for (const { path, issue } of policyIssues(policy)) {
    ctx.addIssue({ code: 'custom', path: [path], message: POLICY_ISSUES[issue] });
  }
});
export type PanelVillagePolicy = z.infer<typeof zPanelVillagePolicy>;

/**
 * A warehouse's capacity for a resource (`PUT /api/admin/warehouse-capacities`): whole units
 * from 0, or `null` for no limit (`upsert_capacity`).
 */
export const zPanelWarehouseCapacity = zWarehouseCapacityInput
  .extend({ capacity: z.int().gte(0).nullable() })
  .strict();
export type PanelWarehouseCapacity = z.infer<typeof zPanelWarehouseCapacity>;

/**
 * A change of a village (`PUT /api/admin/villages/{id}`): its main warehouse (one of its own,
 * the service checks), or whether it is simulated; at least one.
 */
export const zPanelVillageUpdate = zVillageUpdate
  .strict()
  .refine((change) => Object.keys(change).length > 0, {
    message: 'At least one field is required',
  });
export type PanelVillageUpdate = z.infer<typeof zPanelVillageUpdate>;

/** A label as the panel sends it: trimmed, not empty. */
const zLabel = z.string().trim().min(1).max(128);

/** A new flow of a village (`POST /api/admin/flows`): units per game hour, negative to consume. */
export const zPanelFlow = zFlowInput.extend({ label: zLabel.optional() }).strict();
export type PanelFlow = z.input<typeof zPanelFlow>;

/**
 * A change of a flow (`PUT /api/admin/flows/{id}`): its rate, its label (`null` clears it, as
 * `FlowUpdate` reads it), at least one.
 */
export const zPanelFlowChange = zUpdateFlowBody
  .extend({ label: zLabel.nullable().optional() })
  .strict()
  .refine((change) => Object.keys(change).length > 0, {
    message: 'At least one field is required',
  });
export type PanelFlowChange = z.infer<typeof zPanelFlowChange>;

/** Why a route is refused, by field (message codes the SPA translates). */
export const ROUTE_ISSUES = {
  sameVillage: 'sameVillage',
} as const;
export type RouteIssue = keyof typeof ROUTE_ISSUES;

/**
 * A route between two villages as the panel upserts it (`PUT /api/admin/travel-routes`,
 * `upsert_route`): two different villages of one federation (the service checks the federation),
 * a distance in metres. A route an admin wrote is no longer managed by the import: it is never
 * pruned, and replaces the automatic one between the same villages.
 */
export const zPanelRoute = zTravelRouteInput.strict().superRefine((route, ctx) => {
  if (route.fromVillageId === route.toVillageId) {
    ctx.addIssue({ code: 'custom', path: ['toVillageId'], message: ROUTE_ISSUES.sameVillage });
  }
});
export type PanelRoute = z.input<typeof zPanelRoute>;

/**
 * A village's mineral source as the panel upserts it (`PUT /api/admin/mineral-sources`,
 * `upsert_mineral_source`): what is left to mine (whole units from 0, `null` for no end) and the
 * most one mining order asks for (at least 1). The service writes both each time: a
 * `remainingUnits` left out would make the source endless, so the panel always sends it.
 */
export const zPanelMineralSource = zMineralSourceInput
  .extend({ remainingUnits: z.int().gte(0).nullable() })
  .strict();
export type PanelMineralSource = z.infer<typeof zPanelMineralSource>;

/**
 * A world file as the panel sends it (`POST /api/admin/import`, the service's `WorldFile`): the
 * service reads and checks it whole; the panel only refuses what is plainly not one, a JSON
 * without the federation's code, name and planet.
 */
export const zPanelWorldFile = z.looseObject({
  federation: z.looseObject({
    code: z.string().trim().min(1),
    name: z.string().trim().min(1),
    planetInternalName: z.string().trim().min(1),
  }),
});
export type PanelWorldFile = z.infer<typeof zPanelWorldFile>;

/** `stock_history`: a village (the sum of its warehouses) or one warehouse, not neither. */
export const zPanelStockHistoryQuery = zGetStockHistoryQuery.refine(
  (query) => query.village !== undefined || query.warehouse !== undefined,
  { message: 'village or warehouse is required' },
);

/**
 * What a forecast tries (`POST /api/admin/villages/{id}/forecast`, the service's ADR 0024): only the
 * settings a forecast knows, and amounts from 0. Nothing is saved.
 */
const zLeverValues = z.partialRecord(zVillageLever, z.number().min(0).max(1_000_000));
export const zPanelForecast = zForecastInput
  .extend({
    settings: zLeverValues.optional(),
    deliveries: z.record(zUuid, z.number().min(0).max(1_000_000_000)).optional(),
  })
  .strict();
export type PanelForecast = z.input<typeof zPanelForecast>;

/** The settings of one village's economy to save, one at least (`PUT /api/admin/population/settings`). */
/** What shapes the crowd one sees in a village, with the largest value the panel saves for each. */
export const CROWD_SETTINGS = {
  crowd_curfew_hour: 24,
  status_refugee_share: 1,
  status_worker_share: 1,
  status_foreman_share: 1,
  crowd_draw_cap: 2000,
  crowd_transfer_days: 365,
} as const;
export type CrowdSetting = keyof typeof CROWD_SETTINGS;
const CROWD_KEYS = Object.keys(CROWD_SETTINGS) as CrowdSetting[];

const zSavedValues = z.partialRecord(
  z.enum([...zVillageLever.options, ...CROWD_KEYS]),
  z.number().min(0).max(1_000_000),
);

/** A village's crowd as the game is told it, with the settings behind it (`GET …/crowd`). */
export const zVillageCrowd = z.object({
  seed: z.string(),
  size: z.number(),
  inhabitants: z.number(),
  shown: z.number(),
  curfew: z.number(),
  settled: z.number(),
  shift: z.number(),
  settings: z.record(z.enum(CROWD_KEYS), z.number()),
});
export type VillageCrowd = z.infer<typeof zVillageCrowd>;

export const zPanelVillageSettings = z
  .object({
    settings: zSavedValues.refine((values) => Object.keys(values).length > 0, {
      message: 'At least one setting is required',
    }),
  })
  .strict();
export type PanelVillageSettings = z.infer<typeof zPanelVillageSettings>;

/** Who holds a post of a village (`PUT /api/admin/villages/{id}/posts/{post}`); null leaves it vacant. */
export const zPanelPostHolder = zPutPostHolderBody.strict();
export type PanelPostHolder = z.infer<typeof zPanelPostHolder>;

/** The life of one village, as the panel puts it together from the population engine's reads. */
export const zVillageLife = z.object({
  /** The engine's clock, in the years its people live. */
  years: z.number(),
  /** From this age one may hold a post. */
  adultYears: z.number(),
  posts: z.array(zVillagePost),
  /** The people the simulation follows one by one, oldest first. */
  notables: z.array(zNotable),
  /** Latest first. */
  days: z.array(zPopulationDay),
  /** Null while the crowd's economy is switched off. */
  economy: z.object({ fund: z.number(), activity: z.number(), hardship: z.number() }).nullable(),
});
export type VillageLife = z.infer<typeof zVillageLife>;

/** A delivery asked by hand (`POST /api/admin/orders`): from the nearest surplus without origin. */
export const zPanelOrder = zOrderInput
  .strict()
  .refine((o) => o.originVillageId !== o.destinationVillageId, {
    message: 'The origin is the destination',
    path: ['originVillageId'],
  });
export type PanelOrder = z.infer<typeof zPanelOrder>;

/** Where a player or an NPC in the game is sent (`POST /api/admin/players/{id}/move`). */
export const zMovePlayer = z.strictObject({
  /** The planet's name in the game: its scene (`tarsis_3`). */
  planet: z.string().min(1).max(64),
  /** The direction from the planet's centre; the game finds the ground there. */
  x: z.number(),
  y: z.number(),
  z: z.number(),
});
export type MovePlayer = z.infer<typeof zMovePlayer>;
export const zMovePlayerPath = z.object({ id: z.uuid() });

const zPoint = z.tuple([z.number(), z.number(), z.number()]);

/** A cave as the game digs it: points of its planet's frame, in metres. */
export const zCave = z.object({
  planet: z.string(),
  id: z.string(),
  name: z.string(),
  entrance: zPoint,
  rooms: z.array(z.object({ name: z.string(), at: zPoint, radius: z.number() })),
  galleries: z.array(z.object({ width: z.number(), points: z.array(zPoint) })),
});
export type Cave = z.infer<typeof zCave>;

/** The part of the world a game server simulates. */
export const zServerZone = z.object({
  /** The planet's name in the game; null: open space. */
  planet: z.string().nullable(),
  /** A box of the planet's frame (metres); null: the whole of it. */
  bounds: z
    .object({
      min_x: z.number(),
      max_x: z.number(),
      min_y: z.number(),
      max_y: z.number(),
      min_z: z.number(),
      max_z: z.number(),
    })
    .nullable(),
});
export type ServerZone = z.infer<typeof zServerZone>;

/** The world as the game servers hold it (`GET /api/admin/game-map`). */
export const zGameMap = z.object({
  servers: z.array(
    z.object({ name: z.string(), players: z.number(), zones: z.array(zServerZone) }),
  ),
  caves: z.array(zCave),
});
export type GameMap = z.infer<typeof zGameMap>;
