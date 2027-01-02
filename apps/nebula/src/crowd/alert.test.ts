import { expect, it } from 'vitest';
import { comeOut, takeShelter } from './alert';
import { Ways } from './ways';
import type { Seen } from './plan';

const ways = new Ways([], [100, 0, 10, 0]);
const outside = (): Seen => ({ x: 0, z: 0, dx: 0, dz: 0, hidden: false, still: 1 });
const at = (bend: typeof takeShelter, now: number) => {
  const seen = outside();
  bend(seen, 1, 2, (from) => ways.from(from), 1000, now);
  return seen;
};

it('runs to the nearest door after the siren, and stays in', () => {
  expect(at(takeShelter, 1000)).toMatchObject({ x: 0, hidden: false });
  const running = at(takeShelter, 1008);
  expect(running.x).toBeGreaterThan(0);
  expect(at(takeShelter, 1060).hidden).toBe(true);
});

it('comes out once it is over, then is back to their day', () => {
  expect(at(comeOut, 1000).hidden).toBe(true);
  expect(at(comeOut, 1200)).toMatchObject({ x: 0, hidden: false, still: 1 });
});
