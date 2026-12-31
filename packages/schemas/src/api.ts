import { z } from 'zod';
import { UuidSchema } from './common';
import { ItemSchema, ObjectDataSchema, ObjectTypeSchema, Vec3Schema } from './persistence';

/**
 * `GET /api/panel` — what this panel serves: one environment with its Keycloak (ADR 0023), one
 * game server, and the game services it manages (ADR 0024). Never any internal URL (ADR 0011).
 */
export const PanelResponseSchema = z.object({
  environment: z.string(),
  /** The game server of this environment, shown in the top bar. */
  gameServerName: z.string(),
  /** Game services this panel manages, e.g. `persistence`, `social`. */
  services: z.array(z.string()),
  /**
   * The cluster NPC client's studio (ADR 0033), a public address the browser opens: how the NPCs
   * it plays live is managed there. Null without one (or without the `npc` service).
   */
  npcStudioUrl: z.string().nullable().optional(),
});
export type PanelResponse = z.infer<typeof PanelResponseSchema>;

/**
 * `GET /api/me` — the signed-in user, the roles of their session and what they allow
 * (`permissions.ts`, ADR 0023). `user` is null only when the BFF runs without authentication
 * (tests); `access` is false for a signed-in player holding no permission.
 */
export const MeResponseSchema = z.object({
  user: z.object({ id: z.string(), username: z.string(), name: z.string().nullable() }).nullable(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  access: z.boolean(),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;

/** `POST /auth/logout` — where the browser goes next (Keycloak's end of session). */
export const LogoutResponseSchema = z.object({ redirect: z.string() });

/** `GET /api/items/:uuid/ancestors` — root first, closest parent last. */
export const AncestorsResponseSchema = z.object({
  ancestors: z.array(ItemSchema),
  /** Set when the chain stops on a `parent_id` that does not exist (orphan). */
  missingParentId: z.string().nullable(),
  /** True when the walk stopped on a cycle or on the depth guard. */
  truncated: z.boolean(),
});
export type AncestorsResponse = z.infer<typeof AncestorsResponseSchema>;

/** `GET /api/items/:uuid/children-counts`. */
export const ChildrenCountsResponseSchema = z.object({
  total: z.number().int().nonnegative(),
  byType: z.array(z.object({ object_type: z.string(), total: z.number().int().positive() })),
  /** Children whose type has no definition (total minus the per-type counts). */
  other: z.number().int().nonnegative(),
});
export type ChildrenCountsResponse = z.infer<typeof ChildrenCountsResponseSchema>;

/** `POST /api/items/exists` — exact existence check used by the import (ADR 0004). */
export const ExistsRequestSchema = z.object({ uuids: z.array(z.string().min(1)).max(10000) });
export const ExistsResponseSchema = z.object({ existing: z.array(z.string()) });
export type ExistsResponse = z.infer<typeof ExistsResponseSchema>;

/** `GET /api/scenes` — `scenename` values in use, with their type and count. */
export const SceneUsageSchema = z.object({
  scenename: z.string(),
  object_type: z.string(),
  count: z.number().int().positive(),
});
export type SceneUsage = z.infer<typeof SceneUsageSchema>;
export const ScenesResponseSchema = z.object({ scenes: z.array(SceneUsageSchema) });

/**
 * `PUT /api/items/:uuid` — field-level merge on top of the latest stored version (ADR 0009).
 * `base` is the `object_data` the user started editing from; `changes` holds the top-level keys
 * set by the user, `removed` the top-level keys they deleted.
 */
export const UpdateItemRequestSchema = z.object({
  object_type: ObjectTypeSchema,
  base: ObjectDataSchema,
  changes: z.record(z.string(), z.unknown()).default({}),
  removed: z.array(z.string()).default([]),
  /** Apply the user's values even on keys the game changed meanwhile. */
  force: z.boolean().default(false),
});
export type UpdateItemRequest = z.input<typeof UpdateItemRequestSchema>;

/** A key changed both by the user and, since `base`, in the stored item. */
export const EditConflictSchema = z.object({
  key: z.string(),
  base: z.unknown(),
  latest: z.unknown(),
  mine: z.unknown(),
});
export type EditConflict = z.infer<typeof EditConflictSchema>;

export const EditConflictDetailsSchema = z.object({
  conflicts: z.array(EditConflictSchema),
  latest: ItemSchema,
});

/** `POST /api/items` body (same as persistence, UUID required). */
export const CreateItemRequestSchema = z.object({
  object_type: ObjectTypeSchema,
  object_uuid: UuidSchema,
  object_data: ObjectDataSchema,
});

/** `POST /api/items/:uuid/duplicate` (ADR 0017). */
export const DuplicateRequestSchema = z.object({
  /** Parent of the copy (positions are relative to it). */
  parent_id: z.string(),
  position: Vec3Schema.optional(),
  rotation: Vec3Schema.optional(),
  /** Copy the children too, recursively (references remapped). */
  children: z.boolean().default(true),
});
export type DuplicateRequest = z.input<typeof DuplicateRequestSchema>;

/**
 * Search added by the BFF to the item listing (`GET /api/items?q=…`): items of the listed level
 * whose name or UUID contains `q`, case-insensitive. The persistence API has no such filter yet
 * (ADR 0021, item 4); the contract stays when it does.
 */
export const ItemsSearchSchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
});

/** Created copies, the root first, parents before children. */
export const DuplicateResponseSchema = z.object({ created: z.array(ItemSchema) });

/**
 * Types drawn on a body map through their parent (players in their building) rather than as
 * direct children of the body (ADR 0018).
 */
export const MAP_PLACED_THROUGH_PARENT = ['player'];

/** One item on a body map (ADR 0018). */
export const MapPointSchema = z.object({
  object_uuid: z.string(),
  object_type: z.string(),
  /** `object_data.name`, when set. */
  name: z.string().nullable(),
  /** Parent placing the item, when it is not the body itself (a player's building). */
  via: z.string().nullable(),
  /** Degrees, assuming +Y is the pole and longitude 0 the +Z direction. */
  lat: z.number(),
  lon: z.number(),
  /** Metres above the reference radius. */
  altitude: z.number(),
  /** Projected position in metres (azimuthal equidistant, centred on the map centre): east, north. */
  x: z.number(),
  y: z.number(),
  /** A character no player plays (`is_npc`); left out otherwise. */
  npc: z.literal(true).optional(),
  /** Of an item placed by its parent: metres above that parent's floor. */
  up: z.number().optional(),
});
export type MapPoint = z.infer<typeof MapPointSchema>;

/** `GET /api/bodies/:uuid/map` (ADR 0018). */
export const BodyMapResponseSchema = z.object({
  body: z.object({ object_uuid: z.string(), object_type: z.string(), name: z.string().nullable() }),
  /** Median distance of the body's surface children to its centre, in metres (0 if none). */
  referenceRadius: z.number(),
  /** Map centre (centroid of the drawn points). */
  center: z.object({ lat: z.number(), lon: z.number() }),
  points: z.array(MapPointSchema),
  /** Items too high above the surface to be drawn (stations…). */
  inOrbit: z.array(MapPointSchema),
  /** Every type on the body with its count, loaded or not. */
  counts: z.array(z.object({ object_type: z.string(), total: z.number().int() })),
  /** Types too numerous to be loaded within the limit: counted, not drawn. */
  omitted: z.array(z.string()),
});
export type BodyMapResponse = z.infer<typeof BodyMapResponseSchema>;

/** A word of the staff to a player in game, `social`'s limit. */
export const MessageSchema = z.object({ message: z.string().trim().min(1).max(500) });

/** Where an announcement is heard: a point of a body, in its frame, and how far around (metres). */
export const AnnouncementAreaSchema = z.object({
  /** The body, by its scene in the game (`tarsis_3`). */
  scene: z.string().trim().min(1).max(128),
  position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  radiusM: z.number().positive().max(100_000_000),
});
export type AnnouncementArea = z.infer<typeof AnnouncementAreaSchema>;

/** Said to everybody in game, or to those of an area. */
export const AnnouncementSchema = MessageSchema.extend({ area: AnnouncementAreaSchema.optional() });
/** The same area, or none, in a query string. */
export const AudienceQuerySchema = z.union([
  z
    .object({
      scene: AnnouncementAreaSchema.shape.scene,
      x: z.coerce.number(),
      y: z.coerce.number(),
      z: z.coerce.number(),
      radiusM: z.coerce.number().pipe(AnnouncementAreaSchema.shape.radiusM),
    })
    .transform(({ scene, x, y, z, radiusM }): AnnouncementArea => ({
      scene,
      position: { x, y, z },
      radiusM,
    })),
  z.strictObject({}).transform(() => undefined),
]);

/** Players in game it is for, then those whose message left. */
/** Who is in game now; a player who is not there is offline (`GET /api/players/online`). */
export const OnlinePlayersSchema = z.object({
  players: z.array(z.object({ playerId: z.string(), status: z.enum(['online', 'mission']) })),
});
export type OnlinePlayers = z.infer<typeof OnlinePlayersSchema>;

export const AnnouncementAudienceSchema = z.object({ audience: z.int().nonnegative() });
export const AnnouncementResultSchema = AnnouncementAudienceSchema.extend({
  delivered: z.int().nonnegative(),
});
