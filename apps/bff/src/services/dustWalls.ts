import { z } from 'zod';
import type { DustWall, Item } from '@dyingstar-admin/schemas';

/** The game's object of a wall; `universesimulator` makes those people call (its ADR 0029). */
export const DUST_WALL = 'dust_wall';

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
