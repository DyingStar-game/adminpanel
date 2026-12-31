import type { V } from './geometry';

/**
 * HEALPix, nested order: the grid the game publishes its ground on (`DyingStar` ›
 * `scenes/planet/healpix.gd`). Twelve faces, each cut in four again and again; `nside` tiles along
 * a face's edge. Directions are the bodies' own: pole on +Y, angles growing towards -Z.
 */
export interface HealpixTile {
  nside: number;
  face: number;
  x: number;
  y: number;
}

const FACES = 12;
const RING = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4];
const TURN = [1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7];
/** Edge of a tile of `nside` 1, in radians: twelve tiles of the same area share the sphere. */
export const FACE_RADIANS = Math.sqrt((4 * Math.PI) / FACES);

export const FACE_TILES: readonly HealpixTile[] = Array.from({ length: FACES }, (_, face) => ({
  nside: 1,
  face,
  x: 0,
  y: 0,
}));

export const childrenOf = ({ nside, face, x, y }: HealpixTile): HealpixTile[] =>
  [0, 1, 2, 3].map((i) => ({ nside: nside * 2, face, x: 2 * x + (i & 1), y: 2 * y + (i >> 1) }));

export const parentOf = ({ nside, face, x, y }: HealpixTile): HealpixTile | null =>
  nside === 1 ? null : { nside: nside / 2, face, x: x >> 1, y: y >> 1 };

/** Its number among the tiles of its level, as published. */
export function pixelOf({ nside, face, x, y }: HealpixTile): number {
  let nested = 0;
  for (let bit = 1, at = 1; bit < nside; bit *= 2, at *= 4) {
    if (x & bit) nested += at;
    if (y & bit) nested += 2 * at;
  }
  return face * nside * nside + nested;
}

/** The tile of that number: the inverse of `pixelOf`. */
export function tileOf(nside: number, pixel: number): HealpixTile {
  const face = Math.floor(pixel / (nside * nside));
  const tile = { nside, face, x: 0, y: 0 };
  let nested = pixel - face * nside * nside;
  for (let bit = 1; bit < nside; bit *= 2, nested = Math.floor(nested / 4)) {
    if (nested & 1) tile.x += bit;
    if (nested & 2) tile.y += bit;
  }
  return tile;
}

/** Direction of a point of a tile, `u` and `v` from 0 to 1 along its two edges. */
export function pointOf({ nside, face, x, y }: HealpixTile, u: number, v: number): V {
  const fx = (x + u) / nside;
  const fy = (y + v) / nside;
  const ring = (RING[face] ?? 0) - fx - fy;
  // Around a pole the rings shrink to a point; between the caps they all go round the same way.
  const cap = ring < 1 ? ring : ring > 3 ? 4 - ring : 1;
  const height =
    ring < 1 ? 1 - (cap * cap) / 3 : ring > 3 ? (cap * cap) / 3 - 1 : ((2 - ring) * 2) / 3;
  const angle = cap > 0 ? (((TURN[face] ?? 0) * cap + fx - fy) * Math.PI) / (4 * cap) : 0;
  const wide = Math.sqrt(Math.max(0, 1 - height * height));
  return [wide * Math.cos(angle), height, -wide * Math.sin(angle)];
}

/** A direction on a face, from 0 to 1 along its edges when it is inside. */
function onFace([x, height, z]: V, face: number): { fx: number; fy: number } {
  const far = Math.abs(height);
  const cap = far > 2 / 3 ? Math.sqrt(3 * (1 - Math.min(1, far))) : 1;
  const ring = far <= 2 / 3 ? 2 - height * 1.5 : height > 0 ? cap : 4 - cap;
  const turn = TURN[face] ?? 0;
  // The turn nearest to the face's own, whichever way round the angle was counted.
  let along = (Math.atan2(-z, x) * 4) / Math.PI - turn;
  along -= 8 * Math.round(along / 8);
  const sum = (RING[face] ?? 0) - ring;
  return { fx: (sum + along * cap) / 2, fy: (sum - along * cap) / 2 };
}

/** The tile of a level a direction falls in. */
export function tileAt(direction: V, nside: number): HealpixTile {
  let best = { face: 0, fx: 0.5, fy: 0.5, out: Infinity };
  for (let face = 0; face < FACES; face++) {
    const { fx, fy } = onFace(direction, face);
    const out = Math.max(-fx, -fy, fx - 1, fy - 1);
    if (out < best.out) best = { face, fx, fy, out };
  }
  const cell = (f: number) => Math.min(nside - 1, Math.max(0, Math.floor(f * nside)));
  return { nside, face: best.face, x: cell(best.fx), y: cell(best.fy) };
}

/** Where a direction is in a tile, `u` and `v` as in `pointOf`. */
export function placeIn(
  { nside, face, x, y }: HealpixTile,
  direction: V,
): { u: number; v: number } {
  const { fx, fy } = onFace(direction, face);
  return { u: fx * nside - x, v: fy * nside - y };
}
