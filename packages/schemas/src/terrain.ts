import { z } from 'zod';

/** The published heights of one body: a pyramid of HEALPix tiles, `nside` doubling each level. */
export const TerrainBodySchema = z.object({
  /** In every tile's address: what a version serves never changes. */
  version: z.string(),
  nsideMin: z.number().int().positive(),
  nsideMax: z.number().int().positive(),
  /** Version of what its ground is made of, on the same tiles; none published: null. */
  paint: z.string().nullable(),
});
export type TerrainBody = z.infer<typeof TerrainBodySchema>;

/** By body, named after its scene (`tarsis_3`); empty when the panel has no terrain service. */
export const TerrainResponseSchema = z.object({ bodies: z.record(z.string(), TerrainBodySchema) });
export type TerrainResponse = z.infer<typeof TerrainResponseSchema>;

/** The unit of a `TerrainPaint`'s points: this many along each edge of the tile. */
export const PAINT_GRID = 65_536;

/** What the ground of one tile is made of, and the roads over it. */
export const TerrainPaintSchema = z.object({
  /** One over the other, the last on top. */
  zones: z.array(
    z.object({
      /** A rock of the game's catalogue (`corundum_red`), which has its colours; or a colour. */
      rock: z.string().nullable(),
      color: z.string().nullable(),
      /** Its outline, `u, v, u, v…` from the tile's own corner; null when it covers the tile. */
      outline: z.array(z.number().int()).nullable(),
    }),
  ),
  roads: z.array(z.object({ metres: z.number(), line: z.array(z.number().int()) })),
});
export type TerrainPaint = z.infer<typeof TerrainPaintSchema>;
