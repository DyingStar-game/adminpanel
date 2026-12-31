import { describe, expect, it } from 'vitest';
import {
  directionOf,
  dot,
  FACE_TILES,
  pixelOf,
  pointOf,
  tileAt,
  type HealpixTile,
  type V,
} from '@dyingstar-admin/schemas';
import { createProjection } from './camera';
import { carve, heightIn, levelFor, readHeights, tilesInView } from './terrain';

const SIDE = 4;
const heights = (at: (i: number, j: number) => number) =>
  Uint16Array.from({ length: SIDE * SIDE }, (_, k) => at(k % SIDE, Math.floor(k / SIDE)));

/** A tile as `publish_tiles.py` writes it. */
async function published(samples: Uint16Array, deflate = true): Promise<ArrayBuffer> {
  let data: ArrayBuffer = samples.slice().buffer;
  if (deflate) {
    const zipped = new Response(data).body?.pipeThrough(new CompressionStream('deflate'));
    data = await new Response(zipped).arrayBuffer();
  }
  const file = new Uint8Array(12 + data.byteLength);
  const head = new DataView(file.buffer);
  head.setUint32(0, 0x4c545344, true);
  head.setUint32(8, deflate ? 1 : 0, true);
  file.set(new Uint8Array(data), 12);
  return file.buffer;
}

describe('readHeights', () => {
  it('reads a tile, packed or not, and refuses anything else', async () => {
    const samples = heights((i, j) => i * 1000 + j);
    expect(await readHeights(await published(samples))).toEqual(samples);
    expect(await readHeights(await published(samples, false))).toEqual(samples);
    expect(await readHeights(new TextEncoder().encode('<html>An error</html>').buffer)).toBeNull();
    // Not a square: another kind of file.
    expect(await readHeights(await published(samples.slice(1)))).toBeNull();
  });
});

describe('carve', () => {
  const normalAt = (texels: Uint8Array, k: number) =>
    [0, 1, 2].map((c) => (texels[k * 4 + c] ?? 0) / 127.5 - 1) as V;
  it('leaves flat ground facing up, on every face', () => {
    for (const tile of FACE_TILES) {
      const { texels } = carve(
        tile,
        heights(() => 9000),
      );
      for (const [i, j] of [
        [1, 1],
        [2, 1],
      ] as const) {
        const up = pointOf(tile, (i + 0.5) / SIDE, (j + 0.5) / SIDE);
        // Four samples along a face are a coarse sphere.
        expect(dot(normalAt(texels, j * SIDE + i), up)).toBeGreaterThan(0.97);
      }
    }
  });
  it('turns a slope away from what rises', () => {
    const tile: HealpixTile = { nside: 64, face: 4, x: 30, y: 30 };
    const { texels } = carve(
      tile,
      heights((i) => i * 20_000),
    );
    const ahead = pointOf(tile, 1, 0.5);
    const behind = pointOf(tile, 0, 0.5);
    const normal = normalAt(texels, SIDE + 1);
    expect(dot(normal, ahead)).toBeLessThan(dot(normal, behind));
  });
});

describe('what is in view', () => {
  const view = { width: 1440, height: 900 };
  const body = { version: 'v', nsideMin: 1, nsideMax: 64, paint: null };
  const tilesAt = (metresPerPixel: number, lat = 10, lon = 40) => {
    const projection = createProjection({ lat, lon, metresPerPixel }, view, 6e6);
    return tilesInView(projection, view, levelFor(projection.globe, body));
  };
  it('stays within some 150 tiles at any distance, even at a pole', () => {
    for (let metres = 30_000; metres > 400; metres /= 1.3) {
      for (const lat of [10, -85]) {
        const count = tilesAt(metres, lat).length;
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(190);
      }
    }
  });
  it('covers the whole screen when the view leans and turns, and not much more', () => {
    const fine = { ...body, nsideMax: 8192 };
    for (const heading of [0, 0.5, 2, 4]) {
      for (const metresPerPixel of [10, 4, 1, 0.12]) {
        const camera = { lat: 30, lon: 40, metresPerPixel, heading };
        const projection = createProjection(camera, view, 6e6);
        const nside = levelFor(projection.globe, fine);
        const tiles = tilesInView(projection, view, nside);
        const drawn = new Set(tiles.map(pixelOf));
        for (const x of [0, 720, 1440]) {
          for (const y of [0, 450, 900]) {
            const at = projection.toGround(x, y);
            const tile = at && tileAt(directionOf(at.lat, at.lon), nside);
            expect(tile && drawn.has(pixelOf(tile)), `${heading} ${metresPerPixel} ${x},${y}`).toBe(
              true,
            );
          }
        }
        expect(tiles.length).toBeLessThanOrEqual(400);
      }
    }
  });
  it('stops at the finest level published, and starts at the first', () => {
    expect(levelFor(1e9, body)).toBe(64);
    expect(levelFor(1, body)).toBe(1);
  });
  it('leaves out the far side', () => {
    const tiles = tilesAt(20_000, 0, 0);
    const behind = tiles.filter((t) => pointOf(t, 0.5, 0.5)[0] < -0.8);
    expect(behind).toEqual([]);
  });
});

it('reads the height between samples, and past them at an edge', () => {
  const tile: HealpixTile = { nside: 4, face: 4, x: 1, y: 1 };
  const ground = carve(
    tile,
    heights((i) => i * 20_000),
  );
  const [edge, low, high] = [0, 0.375, 0.625].map((u) => heightIn(ground, pointOf(tile, u, 0.5)));
  expect(edge).toBeCloseTo(0, 2);
  expect(low).toBeCloseTo(20_000 / 65_535, 2);
  expect(high).toBeCloseTo(40_000 / 65_535, 2);
});
