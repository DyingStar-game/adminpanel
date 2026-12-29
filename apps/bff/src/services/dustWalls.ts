import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  latLonOf,
  normalize,
  Vec3Schema,
  type DustWall,
  type Item,
  type V,
} from '@dyingstar-admin/schemas';
import dustWall from './dustWall.json';

/**
 * The wall an admin calls in the game (`forced_dust_wall.gd`, `weather_relief.gd`): same warning,
 * speed and size. Its numbers are the game's, brought by `apps/nebula/scripts/dust-wall.mjs`,
 * which also refuses a game that works them out another way than below.
 */
export const DUST_WALL = dustWall.type;
const { leadS, speed, depth, spread, tailDepths } = dustWall;
const [wanderX = 0, wanderY = 0] = dustWall.wander;
/** How far the front as drawn leads the line it runs on, in depths (`front_lead_m(0, 1, 1)`). */
const LEAD_SHARE = wanderX * (0.6 * Math.sin(1.3) + 0.4 * Math.sin(4.1)) + wanderY * Math.sin(0.7);
/** When its tail has left the place its front reaches after `leadS` (`passed_after_s`). */
const PASSED_S =
  (leadS * (1 + LEAD_SHARE * spread) + (tailDepths * depth) / speed) /
  (1 + LEAD_SHARE * spread - tailDepths * spread);
const DEGREES = 180 / Math.PI;

const WallDataSchema = z.object({
  origin_lon: z.number(),
  origin_lat: z.number(),
  east: z.number(),
  north: z.number(),
  speed_m_s: z.number(),
  length_m: z.number(),
  height_m: z.number(),
  born_at: z.number(),
  dies_at: z.number(),
});

/** A wall as the panel's map has it: longitudes the other way round from the game's (ADR 0018). */
export function toWall(item: Item): DustWall | null {
  const data = WallDataSchema.safeParse(item.object_data);
  if (!data.success) return null;
  const w = data.data;
  return {
    id: item.object_uuid,
    lat: w.origin_lat,
    lon: -w.origin_lon,
    east: w.east,
    north: w.north,
    speed: w.speed_m_s,
    length: w.length_m,
    height: w.height_m,
    bornAt: w.born_at,
    diesAt: w.dies_at,
  };
}

/** Where a village stands on its body; null when it has no place. */
export function placeOf(village: Item): { lat: number; lon: number; radius: number } | null {
  const position = Vec3Schema.safeParse(village.object_data.position);
  if (!position.success) return null;
  const at: V = [position.data.x, position.data.y, position.data.z];
  const up = normalize(at);
  return up && { ...latLonOf(up), radius: Math.hypot(...at) };
}

/**
 * The object the game makes when an admin calls a wall (`ForcedDustWall.spawn_data`): it starts
 * upwind of the village and reaches it after `leadS`; drawing, wind, dust and the village's alarm
 * follow from it in the game.
 */
export function dustWallOn(
  village: Item,
  place: { lat: number; lon: number; radius: number },
  wind: { east: number; north: number },
  now: number,
): { item: Item; reachesAt: number } {
  const force = Math.hypot(wind.east, wind.north);
  const [east, north] = force < dustWall.calm ? [0, 1] : [wind.east / force, wind.north / force];
  const away = speed * leadS + LEAD_SHARE * (depth + spread * speed * leadS);
  const wide = place.radius * Math.max(Math.cos(place.lat / DEGREES), 0.01);
  return {
    reachesAt: now + leadS,
    item: {
      object_type: DUST_WALL,
      object_uuid: randomUUID(),
      object_data: {
        scenename: dustWall.scene,
        parent_id: village.object_data.parent_id,
        position: village.object_data.position,
        rotation: { x: 0, y: 0, z: 0 },
        origin_lon: -place.lon - ((east * away) / wide) * DEGREES,
        origin_lat: place.lat - ((north * away) / place.radius) * DEGREES,
        east,
        north,
        speed_m_s: speed,
        length_m: dustWall.length,
        height_m: dustWall.height,
        born_at: now,
        dies_at: now + PASSED_S + dustWall.passedMarginS,
        // Born risen, and as thick as they come.
        age0: dustWall.riseS,
        clear: 1,
      },
    },
  };
}
