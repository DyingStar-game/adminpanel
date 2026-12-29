import { expect, it } from 'vitest';
import { dot, pointOf, type HealpixTile, type V } from '@dyingstar-admin/schemas';
import { RIBBON_STRIDE, ribbons } from './ribbons';

const tile: HealpixTile = { nside: 64, face: 4, x: 30, y: 30 };
const origin = pointOf(tile, 0, 0);

it('lays a road as a strip, each side across the way it goes', () => {
  const line = [0, 32_768, 32_768, 32_768, 65_536, 32_768];
  const { vertices, corners } = ribbons(tile, [{ metres: 12, line }], origin);
  expect(vertices).toHaveLength(3 * 2 * RIBBON_STRIDE);
  expect(corners).toHaveLength(2 * 6);
  const [left, right] = [0, 1].map((i) => [
    ...vertices.slice(i * RIBBON_STRIDE, (i + 1) * RIBBON_STRIDE),
  ]) as [number[], number[]];
  expect(left.slice(0, 6)).toEqual(right.slice(0, 6));
  expect([left[6], right[6]]).toEqual([6, -6]);
  const [from, to] = [pointOf(tile, 0, 0.5), pointOf(tile, 1, 0.5)];
  const way = to.map((v, i) => v - (from[i] ?? 0)) as V;
  expect(dot(left.slice(3, 6) as V, way) / Math.hypot(...way)).toBeCloseTo(0, 2);
});

it('has nothing to draw without roads', () => {
  expect(ribbons(tile, [], origin).corners).toHaveLength(0);
});
