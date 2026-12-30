import { describe, expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { mark, network, stock, village } from '~/test/fixtures';
import { buildHeat, lack } from './heat';
import { formatMass } from './words';

const marks = ['a', 'b', 'c'].map((id, i) => mark({ id, at: directionOf(0, i) }));
const leg = (from: string | null, to: string, quantity: number, over = {}) => ({
  resourceId: 'ore',
  fromVillageId: from,
  toVillageId: to,
  quantity,
  status: 'published',
  ...over,
});
const kilo = () => 1;

it('grows from the threshold down to an empty shelf', () => {
  expect(lack(stock({ available: 60 }))).toBe(0);
  const levels = [49, 25, 1, 0].map((available) => lack(stock({ available })));
  expect([...levels].sort()).toEqual(levels);
  expect(levels.at(-1)).toBe(1);
  // Nobody asks for it there.
  expect(lack(stock({ available: 0, minThreshold: null }))).toBe(0);
});

describe('shortages', () => {
  const net = network({
    villages: [
      village('a', [stock({ available: 0 }), stock({ resourceId: 'water' })]),
      village('b', [stock({ resourceId: 'water', available: 25 })]),
      village('unplaced', [stock({ available: 0 })]),
    ],
  });
  it('takes the worst of each village, or the resource looked at', () => {
    const all = buildHeat('shortage', net, marks, kilo);
    expect([...all.values.keys()]).toEqual(['a', 'b', 'unplaced']);
    expect(all.spots).toHaveLength(2);
    expect([...buildHeat('shortage', net, marks, kilo, 'water').values.keys()]).toEqual(['b']);
  });
});

describe('transport', () => {
  const net = network({
    activeLegs: [
      leg('a', 'b', 100),
      leg('b', 'a', 300),
      leg(null, 'c', 100),
      leg('a', 'b', 999, { status: 'completed' }),
      leg('b', 'c', 10, { resourceId: 'steel' }),
    ] as never,
  });
  it('adds both ways of a road, and ore around the mines', () => {
    const heat = buildHeat('transport', net, marks, (id) => (id === 'steel' ? 10 : 1));
    expect(heat.lines.map((l) => l.weight)).toEqual([1, 0.5]);
    expect(heat.spots).toEqual([{ at: marks[2]?.at, weight: 0.5 }]);
    expect(Object.fromEntries(heat.values)).toEqual({ a: 400, b: 500, c: 200 });
  });
  it('is cold when nothing is ordered', () => {
    expect(buildHeat('transport', network(), marks, kilo)).toMatchObject({ spots: [], lines: [] });
  });
});

it('warms where things are dearer than usual, in proportion', () => {
  const price = (villageId: string, resourceId: string, localFactor: number) => ({
    villageId,
    resourceId,
    localFactor,
    buyPrice: 1,
    sellPrice: 1,
    computedAt: '',
  });
  const prices = [price('a', 'ore', 4), price('a', 'water', 0.5), price('b', 'ore', 2)];
  const heat = (resource?: string) =>
    buildHeat('price', network(), marks, kilo, resource, [...prices, price('c', 'ore', 0.3)]);
  expect(heat().spots.map((s) => s.weight)).toEqual([1, 0.5]);
  // Cheap is cold, and still told.
  expect(heat('water')).toMatchObject({ spots: [], values: new Map([['a', 0.5]]) });
});

it('writes weights in kilograms, then in tonnes', () => {
  expect([950, 12_375, 1_500].map((kg) => formatMass(kg, 'en'))).toEqual([
    '950 kg',
    '12 t',
    '1.5 t',
  ]);
});
