import { expect, it, vi } from 'vitest';
import { createProjection } from '~/lib/camera';
import { drawGhost } from './drawGhost';

const R = 6e6;
const { toScreen, center } = createProjection(
  { lat: 0, lon: 0, metresPerPixel: 20 },
  { width: 800, height: 600 },
  R,
);
const context = () => ({ lineTo: vi.fn(), arc: vi.fn(), setLineDash: vi.fn() });
const draw = (over: object = {}) => {
  const kept = context();
  const ctx = new Proxy(kept as Record<string, unknown>, {
    get: (known, key: string) => (known[key] ??= vi.fn()),
  }) as unknown as CanvasRenderingContext2D;
  drawGhost(ctx, { toScreen }, { at: center, facing: null, from: undefined, ...over }, 20 / R);
  return kept;
};

it('points where the thing would look', () => {
  // North is up on the screen.
  const [tip] = draw({ facing: [0, 1, 0] }).lineTo.mock.calls;
  expect(tip?.[0]).toBeCloseTo(400, 0);
  expect(tip?.[1]).toBeCloseTo(300 - 26, 0);
});

it('shows where it comes from, and nothing behind the globe', () => {
  expect(draw({ from: center }).setLineDash).toHaveBeenCalledWith([6, 5]);
  const [x, y, z] = center;
  expect(draw({ at: [-x, -y, -z] }).arc).not.toHaveBeenCalled();
});
