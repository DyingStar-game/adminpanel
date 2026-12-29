import { expect, it } from 'vitest';
import { SHAPES } from './kit';
import { CORNER_FLOATS, cornersOf } from './shapes';

it('draws every shape within a metre, its faces looking outwards', () => {
  for (const shape of SHAPES) {
    const corners = cornersOf(shape);
    expect(corners.length % (3 * CORNER_FLOATS), shape).toBe(0);
    for (let i = 0; i < corners.length; i += 3 * CORNER_FLOATS) {
      const at = (k: number) => corners[i + k] ?? 0;
      const middle = [0, 1, 2].map((k) => (at(k) + at(k + 6) + at(k + 12)) / 3);
      const normal = [at(3), at(4), at(5)];
      expect(Math.max(...middle.map(Math.abs)), shape).toBeLessThanOrEqual(0.5001);
      expect(Math.hypot(...normal), shape).toBeCloseTo(1);
      // A person has a neck, the only hollow of them all.
      if (shape === 'person') continue;
      // Around their own middle these shapes are convex: outwards is away from it.
      const out = middle.reduce(
        (sum, m, k) => sum + (m - (k === 1 ? -0.2 : 0)) * (normal[k] ?? 0),
        0,
      );
      expect(out, shape).toBeGreaterThan(0);
    }
  }
});
