import { expect, it } from 'vitest';
import { directionOf, type V } from '@dyingstar-admin/schemas';
import { roadWays } from './roadNetwork';

const RADIUS = 6_000_000;
/** Kilometres east and north of a place on the equator. */
const km = (east: number, north: number): V => {
  const degrees = (n: number) => (n * 1000 * 180) / Math.PI / RADIUS;
  return directionOf(degrees(north), degrees(east));
};
const places = new Map([
  ['A', km(0, 0)],
  ['B', km(20, 0)],
  ['C', km(40, 0)],
  ['far', km(20, 60)],
]);
const link = (from: string, to: string) => ({ id: `${from}${to}`, from, to });
const ways = (roads: V[][], ...links: ReturnType<typeof link>[]) =>
  roadWays(roads, places, links, RADIUS);

it('follows the pieces of a road that touch, bends kept and nothing more', () => {
  const [way] = ways(
    [
      [km(0.4, 0), km(10, 5)],
      // Cut there by the edge of a tile, and written the other way round.
      [km(19.6, 0), km(10, 5.02)],
    ],
    link('A', 'B'),
  );
  expect(way?.metres).toBeGreaterThan(21_500);
  expect(way?.metres).toBeLessThan(22_500);
  expect(way?.line).toHaveLength(6);
  expect(way?.line[0]).toEqual(places.get('A'));
  expect(way?.line.at(-1)).toEqual(places.get('B'));
});

it('goes through a village whose streets join two roads', () => {
  const roads = [
    [km(0.4, 0), km(19.2, 0)],
    [km(20.8, 0), km(39.5, 0)],
  ];
  expect(ways(roads, link('A', 'C'), link('A', 'B')).map((w) => w.id)).toEqual(['AC', 'AB']);
});

it('meets a road halfway along a stretch', () => {
  const roads = [
    [km(0.4, 0), km(39.5, 0)],
    [km(20, 0.03), km(20, 59.5)],
  ];
  expect(ways(roads, link('A', 'far'))).toHaveLength(1);
});

it('says nothing where no road goes, or only a long way round', () => {
  const round = [[km(0, 0.4), km(0, 60), km(20, 60), km(20, 0.4)]];
  expect(ways(round, link('A', 'B'), link('A', 'C'), link('A', 'nowhere'))).toEqual([]);
  expect(ways([], link('A', 'B'))).toEqual([]);
});
