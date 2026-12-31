import {
  zMarketCatalog,
  zMarketOrders,
  zMarketTrade,
  zMarketTrades,
} from '@dyingstar-admin/contracts/market';
import type { ServiceTokenSource } from '../auth/serviceToken';
import { createUpstream } from './upstream';

export interface MarketClientOptions {
  /** `market`'s base URL, without `/api` (e.g. `http://service-market:3000`). */
  baseUrl: string;
  timeoutMs: number;
  /** Tokens of `svc-admin`, for its internal API. Unset, the market is off. */
  serviceToken?: ServiceTokenSource | undefined;
}

type Page = { limit: number; offset: number };

/** HTTP client for `market`: its Interne API, as `svc-admin` (`market:read`, `market:settle`). */
export function createMarketClient({ baseUrl, timeoutMs, serviceToken }: MarketClientOptions) {
  const { internal, hasServiceToken } = createUpstream({
    name: 'Market',
    baseUrl,
    timeoutMs,
    serviceToken,
  });
  return {
    catalog: () => internal('GET', '/catalog', zMarketCatalog),
    orders: (query: Page & { status: 'open' | 'partially_filled' }) =>
      internal('GET', '/orders', zMarketOrders, { query }),
    trades: (query: Page & { status?: 'pending' | 'settled' }) =>
      internal('GET', '/trades', zMarketTrades, { query }),
    /** Moves what did not: the goods, then the money. */
    settle: (id: string) =>
      internal('POST', `/trades/${encodeURIComponent(id)}/settle`, zMarketTrade),
    /** Whether it can be read (`svc-admin`'s secret). */
    reads: hasServiceToken,
  };
}
export type MarketClient = ReturnType<typeof createMarketClient>;
