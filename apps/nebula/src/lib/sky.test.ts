import { expect, it } from 'vitest';
import { dot, normalize, type V } from '@dyingstar-admin/schemas';
import { clockOf, sunOver } from './sky';
import type { Body } from './bodies';

/** Of the game's own test (`test_solar_time.gd`): a moment, a place of Sandbox, the hours there. */
const NOW = 1798382109;
const angle = (39.56 * Math.PI) / 180;
const place: V = [Math.cos(angle), 0.4, Math.sin(angle)];
const AHEAD = 15.37889985;
const sandbox = { model: 'tarsis_3', parentId: null };
const nobody = new Map<string, Body>();

it('tells the hour the game does, by the sun of the place', () => {
  const { day, hourAt } = clockOf(sandbox, nobody);
  expect(day).toBe(90_000);
  expect(hourAt(place, NOW)).toBeCloseTo((((NOW / day) % 1) * 24 + AHEAD) % 24, 3);
});

it('has the sun highest at noon', () => {
  const here = normalize(place) as V;
  const { hourAt } = clockOf(sandbox, nobody);
  const heights = Array.from({ length: 250 }, (_, i) => {
    const now = NOW + i * 360;
    return { hour: hourAt(place, now), height: dot(sunOver(sandbox, nobody, now) as V, here) };
  });
  const noon = heights.reduce((a, b) => (b.height > a.height ? b : a));
  expect(Math.abs(noon.hour - 12)).toBeLessThan(0.15);
});

it('keeps the plain time of a moon, and a short day where nothing is known to turn', () => {
  const around = new Map([['p', { star: false } as Body]]);
  expect(clockOf({ ...sandbox, parentId: 'p' }, around).hourAt(place, 45_000)).toBeCloseTo(12);
  expect(clockOf({ model: 'unknown', parentId: null }, nobody).hourAt(place, 360)).toBeCloseTo(6);
  expect(sunOver({ model: 'unknown', parentId: null }, nobody, NOW)).toBeNull();
});
