import { expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { mark, network, village } from '~/test/fixtures';
import { joint, networkPaths, pathOf, pointAlong } from './paths';

const RADIUS = 6e6;
const A = mark({ id: 'A', at: directionOf(0, 0) });
const B = mark({ id: 'B', at: directionOf(0, 0.2) });
const net = network({
  villages: [village('A'), village('B')],
  routes: [
    { id: 'r', fromVillageId: 'A', toVillageId: 'B', active: true },
    { id: 'cut', fromVillageId: 'A', toVillageId: 'C', active: false },
  ],
} as never);

it('walks along a line at an even pace, and stays at its ends', () => {
  // One degree, then three.
  const path = pathOf([directionOf(0, 0), directionOf(0, 1), directionOf(0, 4)], RADIUS);
  const lon = (t: number) =>
    (Math.atan2(pointAlong(path, t)[2], pointAlong(path, t)[0]) * 180) / Math.PI;
  expect(lon(0)).toBeCloseTo(0);
  expect(lon(0.25)).toBeCloseTo(1);
  expect(lon(0.5)).toBeCloseTo(2, 2);
  expect(lon(1)).toBeCloseTo(4);
});

it('follows the road of the game one way and the other', () => {
  const ways = [{ routeId: 'r', metres: 30_000, line: [0, 0, 0.1, 0.1, 0, 0.2] }];
  const paths = networkPaths(net, [A, B], ways, RADIUS);
  expect(paths.size).toBe(2);
  const [there, back] = [paths.get(joint('A', 'B')), paths.get(joint('B', 'A'))];
  expect(there?.road).toBe(true);
  expect(there?.points[1]).toEqual(directionOf(0.1, 0.1));
  expect(back?.points[0]).toEqual(there?.points[2]);
});

it('goes straight without a road, and tells it from a road nobody knows of', () => {
  expect(networkPaths(net, [A, B], [], RADIUS).get('A>B')).toMatchObject({
    points: [A.at, B.at],
    road: false,
  });
  expect(networkPaths(net, [A, B], null, RADIUS).get('A>B')?.road).toBeNull();
  expect(networkPaths(net, [A], null, RADIUS).size).toBe(0);
});
