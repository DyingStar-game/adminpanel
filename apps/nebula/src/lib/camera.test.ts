import { describe, expect, it } from 'vitest';
import { azimuthalEquidistant, directionOf } from '@dyingstar-admin/schemas';
import {
  between,
  createProjection,
  fit,
  leanAt,
  maxMetresPerPixel,
  pan,
  scaleBar,
  zoomAt,
} from './camera';

const view = { width: 1000, height: 800 };
const R = 6_000_000;
const camera = { lat: 20, lon: 40, metresPerPixel: 1000 };

describe('camera', () => {
  it('puts its centre in the middle and reads a place back from the screen', () => {
    const projection = createProjection(camera, view, R);
    expect(projection.toScreen(directionOf(20, 40))).toMatchObject({ front: true });
    const place = directionOf(21, 41);
    const p = projection.toScreen(place);
    expect(projection.toGround(p.x, p.y)?.lat).toBeCloseTo(21, 6);
    expect(projection.toGround(p.x, p.y)?.lon).toBeCloseTo(41, 6);
  });

  it('has north up, east on the same side as the planetary map, and hides the far side', () => {
    const { toScreen } = createProjection(camera, view, R);
    const place = directionOf(20.1, 40.1);
    const { x, y } = azimuthalEquidistant(directionOf(20, 40), R)(place);
    expect(toScreen(place).x).toBeCloseTo(500 + x / 1000, 1);
    expect(toScreen(place).y).toBeCloseTo(400 - y / 1000, 1);
    expect(toScreen(directionOf(-20, -140)).front).toBe(false);
  });

  it('keeps the place under the pointer when it comes closer', () => {
    const at = { x: 700, y: 300 };
    const before = createProjection(camera, view, R).toGround(at.x, at.y);
    const closer = zoomAt(camera, view, R, 0.5, at);
    const after = createProjection(closer, view, R).toGround(at.x, at.y);
    expect(closer.metresPerPixel).toBe(500);
    // Within two pixels: the ground is a sphere, the pointer's plane is not.
    const drift = Math.hypot(
      (after?.lat ?? 0) - (before?.lat ?? 0),
      (after?.lon ?? 0) - (before?.lon ?? 0),
    );
    expect((drift * Math.PI * R) / 180 / 500).toBeLessThan(2);
  });

  it('follows the hand when dragged, and never goes past the whole globe', () => {
    const middle = createProjection(camera, view, R).center;
    const dragged = createProjection(pan(camera, view, R, 100, 60), view, R).toScreen(middle);
    expect(dragged.x).toBeCloseTo(600, -1);
    expect(dragged.y).toBeCloseTo(460, -1);
    const out = zoomAt(camera, view, R, 1e6, { x: 500, y: 400 });
    expect(out.metresPerPixel).toBe(maxMetresPerPixel(R, view));
  });

  it('leans to the north from close, and still finds the ground under the pointer', () => {
    const close = { ...camera, metresPerPixel: 0.5 };
    const projection = createProjection(close, view, R);
    expect(leanAt(20)).toBe(0);
    expect(projection.lean).toBeGreaterThan(0.8);
    // What is looked at stays in the middle, and what is in front stays in front.
    const middle = projection.toScreen(directionOf(20, 40));
    expect([middle.x, middle.y, middle.front]).toEqual([
      expect.closeTo(500, 2),
      expect.closeTo(400, 2),
      true,
    ]);
    const under = projection.toGround(640, 120);
    const back = projection.toScreen(directionOf(under?.lat ?? 0, under?.lon ?? 0));
    expect(back.x).toBeCloseTo(640, 1);
    expect(back.y).toBeCloseTo(120, 1);
    const dragged = createProjection(pan(close, view, R, 80, 50), view, R);
    expect(dragged.toScreen(directionOf(20, 40)).y).toBeCloseTo(450, 0);
  });

  it('frames places, on both sides of the date line too', () => {
    const framed = fit([directionOf(0, 179), directionOf(0, -179)], view, R);
    expect(Math.abs(framed?.lon ?? 0)).toBeCloseTo(180, 5);
    expect(fit([], view, R)).toBeNull();
  });

  it('travels from one place to another', () => {
    const to = { lat: 0, lon: 0, metresPerPixel: 10 };
    expect(between(camera, to, 1).metresPerPixel).toBeCloseTo(10);
    expect(between(camera, to, 0).lat).toBeCloseTo(20);
  });

  it('has a scale of a round distance', () => {
    const { metres, pixels } = scaleBar(37);
    expect(String(metres)).toMatch(/^[125]0*$/);
    expect(pixels).toBeCloseTo(metres / 37);
  });
});
