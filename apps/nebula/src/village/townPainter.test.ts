import { expect, it } from 'vitest';
import { directionOf, type V } from '@dyingstar-admin/schemas';
import { createProjection } from '~/lib/camera';
import { cutAt, TownPainter, townFrame } from './townPainter';

const view = { width: 1000, height: 500 };
const camera = { lat: 14, lon: 44, metresPerPixel: 1 };
const projection = createProjection(camera, view, 6e6);

it('puts a town in the middle when one looks at it, its east to the right', () => {
  const frame = townFrame(directionOf(14, 44), projection, view);
  expect(frame.origin.map((n) => Math.abs(n) < 1e-6)).toEqual([true, true, true]);
  const { x, z } = frame.axes;
  // Half the view's width is one: 500 metres here.
  expect(frame.along(x, 1)[0]).toBeCloseTo(1 / 500);
  // South goes down the screen.
  expect(frame.along(z, 1)[1]).toBeCloseTo(-1 / 250);
});

it('brings what is higher in front', () => {
  const { axes, along } = townFrame(directionOf(14, 44), projection, view);
  expect(along(axes.y, 1)[2]).toBeLessThan(0);
});

it('gives up quietly without a graphics card', () => {
  expect(new TownPainter().paint(view, 1, projection, [1, 0, 0] as V, [], 1)).toBeNull();
});

it('takes the roofs off, then the floors, as one comes closer', () => {
  expect(cutAt(1)).toBe(Infinity);
  const heights = [0.28, 0.15, 0.08, 0.05].map(cutAt);
  expect(heights).toEqual([...heights].sort((a, b) => b - a));
  expect(heights[0]).toBeGreaterThan(20);
  // Below the ceiling of a ground floor.
  expect(cutAt(0.03)).toBeLessThan(2.4);
});
