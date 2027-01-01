import { z } from 'zod';

/** Furthest one may ask to look around a place (metres): a city and its outskirts. */
export const MAX_SURROUNDINGS_RADIUS = 5_000;

/** `GET /api/bodies/:uuid/around`: a place on a body, and how far to look. */
export const SurroundingsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().positive().max(MAX_SURROUNDINGS_RADIUS).default(2_000),
});

export type SurroundingsQuery = z.output<typeof SurroundingsQuerySchema>;

/** Something standing on a body, near a place: enough to draw it where the game has it. */
export const StandingSchema = z.object({
  object_uuid: z.string(),
  object_type: z.string(),
  name: z.string().nullable(),
  /** The game's scene, which gives its shape. */
  scene: z.string().nullable(),
  /** Metres east and south of the place. */
  x: z.number(),
  z: z.number(),
  /** Metres from the body's centre. */
  distance: z.number(),
  /** Turn around the vertical, in radians: 0 has the scene's +X due east, a quarter due north. */
  turn: z.number(),
  /** Of a village: the game's plan of its streets and buildings. */
  layout: z.string().optional(),
  /** Of a village the game has peopled: what its crowd is drawn from, the same for everyone. */
  crowd: z
    .object({
      seed: z.string(),
      /** How many live there, and how many of them the game shows. */
      size: z.number(),
      shown: z.number(),
      /** Hour the itinerant workers are home by, 0 without a curfew. */
      curfew: z.number(),
      /** Share of the production's people who hold their post for good. */
      settled: z.number(),
      /** Hours the game moves its day on by. */
      shift: z.number(),
      /** Those who are NPCs at the moment. */
      held: z.array(z.number()),
    })
    .optional(),
  /** Of a block of homes: rows, columns and floors. */
  homes: z.tuple([z.number(), z.number(), z.number()]).optional(),
  /** Of a rock to mine: its colour (`#rrggbb`), taken from its ground, and what it holds. */
  rock: z.object({ color: z.string().nullable(), mineral: z.string().nullable() }).optional(),
  /** Of a mine: what its plan follows from, and how far it is dug. */
  mine: z
    .object({
      seed: z.number(),
      style: z.string(),
      faces: z.record(z.string(), z.number()),
      limits: z.record(z.string(), z.number()),
    })
    .optional(),
  /** Of a village: its storm alarm, `since` in seconds since 1970. */
  alarm: z.object({ state: z.string(), since: z.number() }).optional(),
  /** Of a vehicle: who the game has in each of its taken seats. */
  seats: z.record(z.string(), z.string()).optional(),
});
export type Standing = z.infer<typeof StandingSchema>;

export const SurroundingsSchema = z.object({
  items: z.array(StandingSchema),
  /** How many there are; the nearest only are given when too many. */
  total: z.number().int(),
});
export type Surroundings = z.infer<typeof SurroundingsSchema>;
