import { expect, it } from 'vitest';
import { createMarketDataset, marketIds } from '@dyingstar-admin/testing';
import { buildApp } from '../test/harness';
import { marketState } from './marketState';

it('sums up the open orders by good, and frees a trade', async () => {
  const { request, market } = buildApp();
  const read = async () => (await request('/api/market')).json();
  expect(await read()).toMatchObject({
    goods: [
      { goodType: 'ore_fer', selling: 150, cheapest: 11, buying: 30, dearest: 9 },
      { goodType: 'food', selling: 0, cheapest: null },
    ],
    stuck: [{ id: marketIds.stuck }],
    complete: true,
  });
  await request(`/api/market/trades/${marketIds.stuck}/settle`, { method: 'POST' });
  expect(market.writes).toEqual([`settle ${marketIds.stuck}`]);
  expect(await read()).toMatchObject({ stuck: [], stuckTotal: 0 });
});

it('says when the book is larger than what it read', async () => {
  const { catalog, orders } = createMarketDataset();
  const page = (offset: number) => ({ items: orders, total: 1e6, limit: 100, offset });
  let calls = 0;
  const state = await marketState({
    catalog: () => Promise.resolve(catalog),
    orders: ({ offset }) => {
      calls += 1;
      return Promise.resolve(page(offset));
    },
    trades: () => Promise.resolve({ items: [], total: 0, limit: 20, offset: 0 }),
  });
  expect(state.complete).toBe(false);
  expect(calls).toBe(40);
});
