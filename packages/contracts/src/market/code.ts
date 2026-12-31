import { z } from 'zod';

/**
 * What the panel reads of `market` (`db/schema/market.ts`, `routes/internal.routes.ts`, read
 * 2026-12-30): what may be traded, the orders of the book, and the trades, whose settlement moves
 * the goods (`inventory`) then the money (`economie`) and may be tried again safely.
 */
const zTimestamp = z.iso.datetime({ offset: true });
const zHolderType = z.enum(['player', 'npc', 'corporation', 'system']);

export const zMarketGood = z.object({
  goodType: z.string(),
  kind: z.enum(['stack', 'instance']),
  unit: z.string().nullable(),
  displayName: z.string().nullable(),
  enabled: z.boolean(),
});
export type MarketGood = z.infer<typeof zMarketGood>;
export const zMarketCatalog = z.array(zMarketGood);

export const ORDER_STATUSES_OPEN = ['open', 'partially_filled'] as const;
export const zMarketOrder = z.object({
  id: z.guid(),
  side: z.enum(['buy', 'sell']),
  goodType: z.string(),
  kind: z.enum(['stack', 'instance']),
  remaining: z.number(),
  /** Credits a unit (stack), or for the whole thing (instance). */
  price: z.number(),
  currency: z.string(),
  holderType: zHolderType,
  holderId: z.guid(),
  status: z.enum(['open', 'partially_filled', 'filled', 'cancelled', 'expired']),
  createdAt: zTimestamp,
});
export type MarketOrder = z.infer<typeof zMarketOrder>;

export const zMarketTrade = z.object({
  id: z.guid(),
  goodType: z.string(),
  quantity: z.number(),
  totalPrice: z.number(),
  currency: z.string(),
  buyerType: zHolderType,
  buyerId: z.guid(),
  sellerType: zHolderType,
  sellerId: z.guid(),
  status: z.enum(['pending', 'settled', 'cancelled']),
  goodsMoved: z.boolean(),
  moneyMoved: z.boolean(),
  /** Why the last try failed. */
  failureReason: z.string().nullable(),
  createdAt: zTimestamp,
  settledAt: zTimestamp.nullable(),
});
export type MarketTrade = z.infer<typeof zMarketTrade>;

const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.int(), limit: z.int(), offset: z.int() });
export const zMarketOrders = page(zMarketOrder);
export const zMarketTrades = page(zMarketTrade);

/** A good as the panel sums up its orders: how much is offered and asked, and the best prices. */
export const zMarketSummary = z.object({
  goodType: z.string(),
  name: z.string().nullable(),
  unit: z.string().nullable(),
  /** No longer traded, whatever is left in the book. */
  enabled: z.boolean(),
  selling: z.number(),
  cheapest: z.number().nullable(),
  buying: z.number(),
  dearest: z.number().nullable(),
});
export type MarketSummary = z.infer<typeof zMarketSummary>;

/** `GET /api/market`: the market at a glance. */
export const zMarketState = z.object({
  goods: z.array(zMarketSummary),
  /** Trades agreed whose goods or money did not follow. */
  stuck: z.array(zMarketTrade),
  stuckTotal: z.int(),
  last: z.array(zMarketTrade),
  /** False when the book is larger than what was read. */
  complete: z.boolean(),
});
export type MarketState = z.infer<typeof zMarketState>;
