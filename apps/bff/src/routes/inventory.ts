import { Hono } from 'hono';
import { z } from 'zod';
import { zHolderType } from '@dyingstar-admin/contracts/inventory';
import type { SessionContext } from '../auth/auth';
import type { InventoryClient } from '../clients/inventory';
import { validate } from '../lib/validate';

const HolderPath = z.object({ type: zHolderType, id: z.uuid() });

/** What a holder owns (ADR 0030), read as `svc-admin` for who holds `inventory:read`. */
export const inventoryRoutes = (inventory: InventoryClient) =>
  new Hono<SessionContext>().get('/holders/:type/:id', validate('param', HolderPath), async (c) => {
    const { type, id } = c.req.valid('param');
    return c.json(await inventory.goodsOf(type, id));
  });
