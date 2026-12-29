import type { Projection, Viewport } from './camera';
import {
  childrenOf,
  cross,
  dot,
  FACE_RADIANS,
  FACE_TILES,
  normalize,
  placeIn,
  pointOf,
  type HealpixTile,
  type TerrainBody,
  type V,
} from '@dyingstar-admin/schemas';

/** A piece of ground ready to be lit: for each sample its normal and height, 0 to 255. */
export interface Ground {
  tile: HealpixTile;
  side: number;
  texels: Uint8Array;
}

/** A tile covers about this many pixels at least: the ground is a backdrop, not a photograph. */
const TILE_PIXELS = 96;

/** The level that suits a globe of that radius in pixels, among those published. */
export function levelFor(globe: number, { nsideMin, nsideMax }: TerrainBody): number {
  const wanted = 2 ** Math.floor(Math.log2((globe * FACE_RADIANS) / TILE_PIXELS));
  return Math.min(nsideMax, Math.max(nsideMin, wanted));
}

/** The tiles of a level the viewer sees, found from the faces down: a few dozen on any body. */
export function tilesInView(
  { center, globe, toScreen }: Projection,
  view: Viewport,
  nside: number,
): HealpixTile[] {
  const seen = (tile: HealpixTile) => {
    const middle = pointOf(tile, 0.5, 0.5);
    const corners = [
      pointOf(tile, 0, 0),
      pointOf(tile, 1, 0),
      pointOf(tile, 0, 1),
      pointOf(tile, 1, 1),
    ];
    const reach = Math.acos(Math.min(1, ...corners.map((c) => dot(c, middle)))) * 1.05;
    if (dot(middle, center) < -Math.sin(Math.min(reach, Math.PI / 2))) return false;
    const { x, y } = toScreen(middle);
    const r = globe * reach;
    return x > -r && y > -r && x < view.width + r && y < view.height + r;
  };
  let tiles = FACE_TILES.filter(seen);
  for (let level = 1; level < nside; level *= 2) tiles = tiles.flatMap(childrenOf).filter(seen);
  return tiles;
}

const MAGIC = 0x4c545344; // "DSTL"
const HEADER = 12;
const DEFLATED = 1;

/** The heights of a published tile, or null when it is not one this reads. */
export async function readHeights(file: ArrayBuffer): Promise<Uint16Array | null> {
  if (file.byteLength <= HEADER) return null;
  const head = new DataView(file);
  if (head.getUint32(0, true) !== MAGIC) return null;
  let data = file.slice(HEADER);
  if (head.getUint32(8, true) & DEFLATED) {
    const packed = new Response(data).body;
    if (!packed) return null;
    data = await new Response(packed.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  }
  const samples = data.byteLength / 2;
  return Number.isInteger(Math.sqrt(samples)) && samples > 4 ? new Uint16Array(data) : null;
}

/**
 * How far heights are pushed out of the sphere to be lit, as a share of its radius; less from
 * close, where the same slopes are steeper. True relief is a few thousandths: it would not show.
 */
const relief = (nside: number) => 0.16 / Math.sqrt(nside);

/** The ground as light sees it: raised, then the normal of each sample in the body's own frame. */
export function carve(tile: HealpixTile, heights: Uint16Array): Ground {
  const side = Math.sqrt(heights.length);
  const push = relief(tile.nside);
  const points: V[] = [];
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const raised = 1 + (push * (heights[j * side + i] ?? 0)) / 65535;
      const p = pointOf(tile, (i + 0.5) / side, (j + 0.5) / side);
      points.push([p[0] * raised, p[1] * raised, p[2] * raised]);
    }
  }
  const at = (i: number, j: number) => points[j * side + i] as V;
  const last = side - 1;
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const texels = new Uint8Array(side * side * 4);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const along = minus(at(clamp(i + 1), j), at(clamp(i - 1), j));
      const across = minus(at(i, clamp(j + 1)), at(i, clamp(j - 1)));
      // The two edges turn so that their product points out of the ground, on every face.
      const normal = normalize(cross(along, across)) ?? at(i, j);
      const o = (j * side + i) * 4;
      for (const c of [0, 1, 2] as const) texels[o + c] = Math.round((normal[c] + 1) * 127.5);
      texels[o + 3] = (heights[j * side + i] ?? 0) >> 8;
    }
  }
  return { tile, side, texels };
}
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Height of the ground under a direction, 0 to 1, between the four samples around it. */
export function heightIn({ tile, side, texels }: Ground, direction: V): number {
  const { u, v } = placeIn(tile, direction);
  const inside = (k: number) => Math.min(side - 1, Math.max(0, k));
  const sample = (i: number, j: number) =>
    (texels[(inside(j) * side + inside(i)) * 4 + 3] ?? 0) / 255;
  const x = u * side - 0.5;
  const y = v * side - 0.5;
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j];
  return (
    (sample(i, j) * (1 - fx) + sample(i + 1, j) * fx) * (1 - fy) +
    (sample(i, j + 1) * (1 - fx) + sample(i + 1, j + 1) * fx) * fy
  );
}
