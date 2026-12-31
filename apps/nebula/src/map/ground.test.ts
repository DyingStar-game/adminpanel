import { describe, expect, it, vi } from 'vitest';
import { dot, pointOf, type HealpixTile } from '@dyingstar-admin/schemas';
import { createProjection } from '~/lib/camera';
import { keyOf } from '~/lib/tileStore';
import { BodyGround } from './ground';
import { clipAxes, grains, northWestOf, windowOf } from './groundPainter';

const view = { width: 1000, height: 800 };
const at = (metresPerPixel: number, heading?: number) =>
  createProjection({ lat: 0, lon: 0, metresPerPixel, heading }, view, 6e6);
const light = { sun: null, radius: 6e6 };
const body = { version: 'v', nsideMin: 1, nsideMax: 64, paint: 'p' };
const nothing = () => Promise.resolve(null);

describe('BodyGround', () => {
  it('shows nothing before any ground came: the plain disc stays', () => {
    const ground = new BodyGround(body, '#c28f73', { heights: nothing, paint: nothing });
    expect(ground.image(view, at(15_000), light)).toBeNull();
    ground.close();
  });

  it('asks for the coarsest first, and for a new level once the zoom settles', async () => {
    const asked = { heights: [] as string[], paint: [] as string[] };
    const note = (list: string[]) => (tile: HealpixTile) => {
      list.push(keyOf(tile));
      return Promise.resolve(null);
    };
    const ground = new BodyGround(body, '#c28f73', {
      heights: note(asked.heights),
      paint: note(asked.paint),
    });
    const again = vi.fn();
    ground.watch(again);
    ground.image(view, at(12_000), light);
    expect(asked.heights[0]).toMatch(/^1\//);
    await vi.waitFor(() => {
      for (const list of Object.values(asked)) {
        expect(list.some((k) => k.startsWith('4/'))).toBe(true);
      }
    });
    const reached = () => Object.values(asked).map((l) => l.some((k) => k.startsWith('16/')));
    ground.image(view, at(3000), light);
    expect(reached()).toEqual([false, false]);
    again.mockClear();
    await vi.waitFor(() => expect(again).toHaveBeenCalled());
    ground.image(view, at(3000), light);
    expect(reached()).toEqual([true, true]);
    ground.close();
  });
});

it.each([9000, 1])('lands on the clip space the ground is drawn in, at %s m per pixel', (scale) => {
  const projection = at(scale);
  const direction = pointOf({ nside: 4, face: 4, x: 1, y: 2 }, 0.2, 0.7);
  const { x, y, lift } = clipAxes(projection, view);
  const pixel = projection.toScreen(direction);
  expect(((dot(direction, x) + 1) / 2) * view.width).toBeCloseTo(pixel.x, 4);
  expect(((1 - dot(direction, y) + lift) / 2) * view.height).toBeCloseTo(pixel.y, 4);
});

it('is lit from the same side whichever way the view leans and turns', () => {
  const [flat, ...turned] = [at(100), at(1, 0), at(1, 2), at(0.2, 4)].map(northWestOf);
  for (const lamp of turned) {
    lamp.forEach((v, i) => expect(v).toBeCloseTo(flat?.[i] ?? NaN, 6));
  }
  // The top left of the map as it is seen from afar.
  expect(dot(flat ?? [0, 0, 0], at(100).north)).toBeGreaterThan(0.6);
  expect(dot(flat ?? [0, 0, 0], at(100).east)).toBeLessThan(-0.6);
});

it('finds a tile in the one above it that is drawn instead', () => {
  const above = { nside: 4, face: 2, x: 1, y: 3 };
  expect(windowOf(above, above)).toEqual([0, 0, 1]);
  expect(windowOf({ nside: 16, face: 2, x: 7, y: 12 }, above)).toEqual([0.75, 0, 0.25]);
});

it('fades grains in and out without a jump as one comes closer', () => {
  const sum = (metres: number) => {
    const list = grains(metres, 1);
    return new Map(list.map((g) => [g.metres, g.weight]));
  };
  for (let metres = 0.2; metres < 100; metres *= 1.01) {
    const [now, next] = [sum(metres), sum(metres * 1.01)];
    for (const size of new Set([...now.keys(), ...next.keys()])) {
      expect(Math.abs((now.get(size) ?? 0) - (next.get(size) ?? 0))).toBeLessThan(0.02);
    }
  }
});
