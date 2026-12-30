import { Hono } from 'hono';
import { z } from 'zod';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { MarketClient } from '../clients/market';
import { validate } from '../lib/validate';
import { marketState } from '../services/marketState';

/**
 * `market`, read as `svc-admin` for who holds `market:read` (mounted behind `market.read`); a
 * trade whose goods or money did not follow is tried again with `market:settle`.
 */
export const marketRoutes = (market: MarketClient) =>
  new Hono<SessionContext>()
    .get('/', async (c) => c.json(await marketState(market)))
    .post(
      '/trades/:id/settle',
      requirePermission('market.settle'),
      validate('param', z.object({ id: z.uuid() })),
      async (c) => c.json(await market.settle(c.req.valid('param').id)),
    );
