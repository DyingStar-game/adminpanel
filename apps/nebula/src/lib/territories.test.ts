import { expect, it } from 'vitest';
import { mark, network } from '~/test/fixtures';
import { Hierarchy } from './powers';
import { buildTerritories, villagesUnder } from './territories';

const hierarchy = new Hierarchy([
  { id: 'ares', name: 'ARES', level: 'federation', parentId: null },
  { id: 'north', name: 'North', level: 'region', parentId: 'ares' },
  { id: 'c1', name: 'C1', level: 'commune', parentId: 'north' },
  { id: 'c2', name: 'C2', level: 'commune', parentId: 'north' },
  { id: 'c3', name: 'C3', level: 'commune', parentId: 'ares' },
]);
const communes = new Map([
  ['v1', 'c1'],
  ['v2', 'c2'],
  ['v3', 'c3'],
]);
const marks = ['v1', 'v2', 'v3', 'lone'].map((id) => mark({ id, name: id }));
const roads = network({
  routes: [
    { id: 'a', fromVillageId: 'v1', toVillageId: 'v2', active: true },
    { id: 'b', fromVillageId: 'v2', toVillageId: 'v3', active: true },
  ] as never,
});
const seen = (level: 'commune' | 'region' | 'federation') =>
  buildTerritories(hierarchy, communes, marks, roads, level).map((t) => [
    t.power.id,
    t.villages.map((v) => v.id),
    t.roads.length,
  ]);

it('gathers villages under who holds them at the level looked at', () => {
  expect(seen('commune')).toHaveLength(3);
  expect(seen('region')).toEqual([
    ['north', ['v1', 'v2'], 1],
    ['c3', ['v3'], 0],
  ]);
  expect(seen('federation')).toEqual([['ares', ['v1', 'v2', 'v3'], 2]]);
});

it('counts the villages under a power through every level', () => {
  expect(villagesUnder(hierarchy, communes, 'north')).toEqual(['v1', 'v2']);
  expect(villagesUnder(hierarchy, communes, 'ares')).toHaveLength(3);
});
