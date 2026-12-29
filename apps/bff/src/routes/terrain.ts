import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { z } from 'zod';
import type { TerrainPaint, TerrainResponse } from '@dyingstar-admin/schemas';
import type { TerrainClient } from '../clients/terrain';
import { notFound } from '../lib/errors';
import { validate } from '../lib/validate';

/** The version is in the address: the browser never asks for the same tile twice. */
const FOR_GOOD = 'private, max-age=31536000, immutable';

const TileParams = z.object({
  body: z.string().min(1),
  version: z.string().min(1),
  nside: z.coerce.number().int().positive(),
  pixel: z.coerce.number().int().nonnegative(),
});

/**
 * The ground of the bodies, for the map (ADR 0035): relayed, since the tile service allows no
 * other origin. Always there, empty without a service: a map without ground is no error.
 */
export const terrainRoutes = (terrain: TerrainClient | undefined) =>
  new Hono()
    .get('/', async (c) =>
      c.json<TerrainResponse>({ bodies: terrain ? await terrain.bodies() : {} }),
    )
    .get(
      '/:body/:version/paint/:nside/:pixel',
      compress(),
      validate('param', TileParams),
      async (c) => {
        if (!terrain) throw notFound('No terrain service');
        const { body, version, nside, pixel } = c.req.valid('param');
        const paint = await terrain.paint(body, version, nside, pixel);
        c.header('Cache-Control', FOR_GOOD);
        return c.json<TerrainPaint>(paint);
      },
    )
    .get('/:body/:version/:nside/:pixel', validate('param', TileParams), async (c) => {
      if (!terrain) throw notFound('No terrain service');
      const { body, version, nside, pixel } = c.req.valid('param');
      const tile = await terrain.tile(body, version, nside, pixel);
      c.header('Cache-Control', FOR_GOOD);
      return tile
        ? c.body(tile, 200, { 'Content-Type': 'application/octet-stream' })
        : c.body(null, 204);
    });
