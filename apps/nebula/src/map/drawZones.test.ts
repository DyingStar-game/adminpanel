import { expect, it, vi } from 'vitest';
import { createProjection } from '~/lib/camera';
import type { ZoneSpot } from '~/lib/zones';
import { hitAt } from './drawBody';
import { drawZones } from './drawZones';

const view = { width: 800, height: 600 };
const R = 6e6;
const camera = { lat: 0, lon: 0, metresPerPixel: 20 };
const projection = createProjection(camera, view, R);
const zone = (id: string, radiusM: number, over: Partial<ZoneSpot> = {}): ZoneSpot => ({
  id,
  name: id,
  at: projection.center,
  radiusM,
  drawn: true,
  ...over,
});
const context = () => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (kept, key: string) => (kept[key] ??= vi.fn()),
  });
  return ctx as unknown as CanvasRenderingContext2D;
};

it('answers the zones in view, a small one before the large one around it', () => {
  const [x = 0, y = 0, z = 0] = projection.center;
  const zones = [
    zone('large', 4000),
    zone('small', 400),
    zone('behind', 400, { at: [-x, -y, -z] }),
  ];
  const hits = drawZones(context(), view, projection, zones, 20, R, undefined);
  expect(hits.map((h) => [h.id, h.r])).toEqual([
    ['small', 20],
    ['large', 200],
  ]);
  expect(hitAt(hits, 405, 300)).toMatchObject({ id: 'small' });
  expect(hitAt(hits, 500, 300)).toMatchObject({ id: 'large' });
  expect(hitAt(hits, 700, 300)).toBeNull();
});

it('keeps a tiny zone large enough to be picked', () => {
  const [hit] = drawZones(context(), view, projection, [zone('tiny', 1)], 20, R, 'tiny');
  expect(hit?.r).toBe(5);
});
