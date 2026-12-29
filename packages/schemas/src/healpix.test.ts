import { expect, it } from 'vitest';
import { dot, type V } from './geometry';
import {
  childrenOf,
  FACE_TILES,
  parentOf,
  pixelOf,
  placeIn,
  pointOf,
  tileAt,
  tileOf,
} from './healpix';

const near = (a: V, b: V) => expect(dot(a, b)).toBeCloseTo(1, 9);

it('numbers every tile of a level once, children after their parent', () => {
  const level = FACE_TILES.flatMap(childrenOf).flatMap(childrenOf);
  expect(level.map(pixelOf)).toEqual(level.map((_, i) => i));
  expect(level.map((_, i) => tileOf(4, i))).toEqual(level);
  for (const tile of level) {
    const parent = parentOf(tile);
    expect(parent && pixelOf(parent)).toBe(Math.floor(pixelOf(tile) / 4));
  }
});

it('covers the sphere from pole to pole, a child on its quarter of the parent', () => {
  near(pointOf({ nside: 1, face: 0, x: 0, y: 0 }, 1, 1), [0, 1, 0]);
  near(pointOf({ nside: 1, face: 8, x: 0, y: 0 }, 0, 0), [0, -1, 0]);
  near(pointOf({ nside: 1, face: 4, x: 0, y: 0 }, 0.5, 0.5), [1, 0, 0]);
  // A quarter turn is towards -Z.
  near(pointOf({ nside: 1, face: 5, x: 0, y: 0 }, 0.5, 0.5), [0, 0, -1]);
  for (const face of FACE_TILES) {
    childrenOf(face).forEach((child, i) =>
      near(pointOf(child, 0.5, 0.5), pointOf(face, 0.25 + 0.5 * (i & 1), 0.25 + 0.5 * (i >> 1))),
    );
  }
});

it('finds back the tile and the place of any direction', () => {
  for (const tile of FACE_TILES.flatMap(childrenOf).flatMap(childrenOf)) {
    const direction = pointOf(tile, 0.3, 0.8);
    expect(tileAt(direction, 4)).toEqual(tile);
    const { u, v } = placeIn(tile, direction);
    expect(u).toBeCloseTo(0.3, 9);
    expect(v).toBeCloseTo(0.8, 9);
  }
});
