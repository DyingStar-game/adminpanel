import { http, HttpResponse } from 'msw';
import type { MarketGood, MarketOrder, MarketTrade } from '@dyingstar-admin/contracts/market';
import { organisationIds, socialIds } from './socialMock';

/** Base URL used by tests for the mocked `market` service. */
export const MARKET_URL = 'http://market.test';

export const marketIds = {
  /** Goods delivered, money refused. */
  stuck: '3a7ce700-0000-4000-8000-000000000001',
  settled: '3a7ce700-0000-4000-8000-000000000002',
} as const;

const at = '2026-10-10T09:00:00.000Z';
const order = (n: number, over: Partial<MarketOrder>): MarketOrder => ({
  id: `3a7ce700-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`,
  side: 'sell',
  goodType: 'ore_fer',
  kind: 'stack',
  remaining: 100,
  price: 12,
  currency: 'credits',
  holderType: 'player',
  holderId: socialIds.reporter,
  status: 'open',
  createdAt: at,
  ...over,
});
const trade = (over: Partial<MarketTrade> & Pick<MarketTrade, 'id'>): MarketTrade => ({
  goodType: 'ore_fer',
  quantity: 40,
  totalPrice: 480,
  currency: 'credits',
  buyerType: 'corporation',
  buyerId: organisationIds.mining,
  sellerType: 'player',
  sellerId: socialIds.reporter,
  status: 'settled',
  goodsMoved: true,
  moneyMoved: true,
  failureReason: null,
  createdAt: at,
  settledAt: at,
  ...over,
});

export interface MarketDataset {
  catalog: MarketGood[];
  orders: MarketOrder[];
  trades: MarketTrade[];
}

export const createMarketDataset = (): MarketDataset => ({
  catalog: [
    { goodType: 'food', kind: 'stack', unit: 'kg', displayName: 'Food', enabled: true },
    { goodType: 'ore_fer', kind: 'stack', unit: 'kg', displayName: 'Iron ore', enabled: true },
  ],
  orders: [
    order(1, {}),
    order(2, { price: 11, remaining: 50, status: 'partially_filled' }),
    order(3, { side: 'buy', price: 9, remaining: 30 }),
    order(4, { status: 'cancelled', price: 1 }),
  ],
  trades: [
    trade({
      id: marketIds.stuck,
      status: 'pending',
      moneyMoved: false,
      failureReason: 'INSUFFICIENT_FUNDS',
      settledAt: null,
    }),
    trade({ id: marketIds.settled }),
  ],
});

/** MSW handlers reproducing the part of `market`'s Interne API the panel uses. */
export function createMarketMock(baseUrl = MARKET_URL, data = createMarketDataset()) {
  const writes: string[] = [];
  const tokens: (string | null)[] = [];
  const paged = (request: Request, rows: { status: string }[]) => {
    tokens.push(request.headers.get('Authorization'));
    const query = new URL(request.url).searchParams;
    const limit = Number(query.get('limit') ?? 20);
    const offset = Number(query.get('offset') ?? 0);
    const found = rows.filter((r) => !query.get('status') || r.status === query.get('status'));
    const items = found.slice(offset, offset + limit);
    return HttpResponse.json({ items, total: found.length, limit, offset });
  };
  const handlers = [
    http.get(`${baseUrl}/api/internal/catalog`, () => HttpResponse.json(data.catalog)),
    http.get(`${baseUrl}/api/internal/orders`, ({ request }) => paged(request, data.orders)),
    http.get(`${baseUrl}/api/internal/trades`, ({ request }) => paged(request, data.trades)),
    http.post(`${baseUrl}/api/internal/trades/:id/settle`, ({ params }) => {
      writes.push(`settle ${String(params.id)}`);
      const found = data.trades.find((t) => t.id === params.id);
      if (!found)
        return HttpResponse.json(
          { error: 'NOT_FOUND', message: 'Trade not found', status: 404 },
          { status: 404 },
        );
      Object.assign(found, {
        status: 'settled',
        goodsMoved: true,
        moneyMoved: true,
        failureReason: null,
        settledAt: new Date().toISOString(),
      });
      return HttpResponse.json(found);
    }),
  ];
  return { handlers, data, writes, tokens };
}
