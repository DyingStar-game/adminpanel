import { expect, it } from 'vitest';
import { Ways } from './ways';

it('goes to the nearest door round the walls, never through them', () => {
  // A wall across the way, from z = -5 to 5.
  const walls = Array.from({ length: 11 }, (_, i) => [i - 5, 5, 5]);
  const way = new Ways(walls, [10, 0, -30, 0]).from({ x: 0.5, z: 0.5 });
  expect(way?.at(-1)?.x).toBeCloseTo(10.5);
  expect(Math.max(...(way ?? []).map((p) => Math.abs(p.z)))).toBeGreaterThan(5);
  expect(new Ways(walls, []).from({ x: 0, z: 0 })).toBeUndefined();
});
