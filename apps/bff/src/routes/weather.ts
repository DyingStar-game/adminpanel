import { Hono } from 'hono';
import { z } from 'zod';
import type { Weather } from '@dyingstar-admin/schemas';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { WeatherClient } from '../clients/weather';
import { notFound } from '../lib/errors';
import { validate } from '../lib/validate';
import { DUST_WALL, toWall } from '../services/dustWalls';
import type { ItemsService } from '../services/items';

const BodyParam = z.object({ uuid: z.string().min(1) });
const WallParam = BodyParam.extend({ wall: z.string().min(1) });
/** More walls than this at once would hide a whole body. */
const MOST_WALLS = 100;

/** The weather of the bodies (ADR 0035), and the walls of dust an admin calls, as in the game. */
export const weatherRoutes = (weather: WeatherClient, items: ItemsService | undefined) =>
  new Hono<SessionContext>()
    .get('/:uuid', validate('param', BodyParam), async (c) => {
      const { uuid } = c.req.valid('param');
      const at = Date.now() / 1000;
      const [body, walls] = await Promise.all([
        weather.of(uuid),
        items?.list({ object_type: DUST_WALL, parent_id: uuid, page: 1, page_size: MOST_WALLS }),
      ]);
      return c.json<Weather>({
        at,
        grid: body?.grid ?? null,
        systems: body?.systems ?? [],
        walls: (walls?.items ?? []).flatMap((item) => {
          const wall = toWall(item);
          return wall && wall.diesAt > at ? [wall] : [];
        }),
      });
    })
    .delete(
      '/:uuid/dust-walls/:wall',
      requirePermission('weather.dustWall'),
      validate('param', WallParam),
      async (c) => {
        if (!items) throw notFound('No persistence service');
        const { uuid, wall } = c.req.valid('param');
        // This right is over walls alone, not over whatever object has that id.
        const item = await items.get(wall);
        if (item.object_type !== DUST_WALL || item.object_data.parent_id !== uuid) {
          throw notFound('No such wall of dust on this body');
        }
        await items.remove(wall);
        return c.body(null, 204);
      },
    );
