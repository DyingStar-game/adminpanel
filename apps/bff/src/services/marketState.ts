import {
  ORDER_STATUSES_OPEN,
  type MarketOrder,
  type MarketState,
  type MarketSummary,
} from '@dyingstar-admin/contracts/market';
import type { MarketClient } from '../clients/market';

const BATCH = 100;
/** Orders read at most, of each status: beyond, the summary says it is partial. */
const CAP = 2_000;
const TRADES = 20;

async function openOrders(market: Pick<MarketClient, 'orders'>) {
  const orders: MarketOrder[] = [];
  let complete = true;
  for (const status of ORDER_STATUSES_OPEN) {
    for (let offset = 0; ; offset += BATCH) {
      if (offset >= CAP) {
        complete = false;
        break;
      }
      const page = await market.orders({ status, limit: BATCH, offset });
      orders.push(...page.items);
      if (offset + page.items.length >= page.total || page.items.length === 0) break;
    }
  }
  return { orders, complete };
}

/** The market at a glance: each good's offers and requests, and the trades that did not follow. */
export async function marketState(
  market: Pick<MarketClient, 'catalog' | 'orders' | 'trades'>,
): Promise<MarketState> {
  const [catalog, { orders, complete }, stuck, last] = await Promise.all([
    market.catalog(),
    openOrders(market),
    market.trades({ status: 'pending', limit: TRADES, offset: 0 }),
    market.trades({ status: 'settled', limit: TRADES, offset: 0 }),
  ]);
  const goods = new Map<string, MarketSummary>(
    catalog.map(({ goodType, displayName, unit, enabled }) => [
      goodType,
      {
        goodType,
        name: displayName,
        unit,
        enabled,
        selling: 0,
        cheapest: null,
        buying: 0,
        dearest: null,
      },
    ]),
  );
  for (const { goodType, side, remaining, price } of orders) {
    const good = goods.get(goodType);
    if (!good) continue;
    if (side === 'sell') {
      good.selling += remaining;
      good.cheapest = Math.min(good.cheapest ?? price, price);
    } else {
      good.buying += remaining;
      good.dearest = Math.max(good.dearest ?? price, price);
    }
  }
  const busy = (g: MarketSummary) => Number(g.selling > 0) + Number(g.buying > 0);
  return {
    // What is on offer or asked first; what may be traded and is not comes after.
    goods: [...goods.values()].sort(
      (a, b) => busy(b) - busy(a) || a.goodType.localeCompare(b.goodType),
    ),
    stuck: stuck.items,
    stuckTotal: stuck.total,
    last: last.items,
    complete,
  };
}
