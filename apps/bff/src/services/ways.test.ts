import { expect, it, vi } from 'vitest';
import { directionOf, type V } from '@dyingstar-admin/schemas';
import type { TerrainClient } from '../clients/terrain';
import { createWays } from './ways';

const at = (id: string, lon: number) => {
  const [x, y, z] = directionOf(0, lon).map((n) => n * 6_000_000) as V;
  return { id, x, y, z };
};
const route = (id: string, toVillageId: string, active = true) => ({
  ...{ id, toVillageId, active },
  fromVillageId: 'A',
});
const network = {
  villages: [at('A', 10), at('B', 10.2), at('C', 10.4), { id: 'unplaced', x: null }],
  routes: [route('AB', 'B'), route('AC', 'C'), route('cut', 'B', false), route('?', 'unplaced')],
};
const terrain = (version: string | null) => {
  const roadsAround = vi.fn(async () => [[directionOf(0, 10.005), directionOf(0, 10.195)]]);
  return { roadsAround, roadsVersion: async () => version } as unknown as TerrainClient & {
    roadsAround: typeof roadsAround;
  };
};

it('tells the road a route follows, and works it out once', async () => {
  const roads = terrain('m1');
  const ways = createWays(roads);
  const first = await ways('tarsis_3', network);
  expect(first?.map((w) => w.routeId)).toEqual(['AB']);
  expect(first?.[0]?.line.slice(0, 2)).toEqual([0, 10]);
  expect(first?.[0]?.metres).toBeCloseTo(20_944, -2);
  await ways('tarsis_3', network);
  expect(roads.roadsAround).toHaveBeenCalledOnce();
  await ways('tarsis_3', { ...network, routes: network.routes.slice(1) });
  expect(roads.roadsAround).toHaveBeenCalledTimes(2);
});

it('goes through a village the simulation does not run', async () => {
  const roads = terrain('m1');
  roads.roadsAround.mockResolvedValue([
    [directionOf(0, 10.005), directionOf(0, 10.095)],
    [directionOf(0, 10.105), directionOf(0, 10.195)],
  ]);
  const ways = createWays(roads);
  expect(await ways('tarsis_3', network)).toEqual([]);
  expect(await ways('tarsis_3', network, [at('between', 10.1)])).toHaveLength(1);
});

it('does not say there is no road where the game publishes none', async () => {
  expect(await createWays(terrain(null))('tarsis_4', network)).toBeNull();
});
