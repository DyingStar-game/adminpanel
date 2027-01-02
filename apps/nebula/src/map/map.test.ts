import { describe, expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { mark } from '~/test/fixtures';
import { cluster, createLabelSpace } from './cluster';
import { drawnOn, hitAt, shares, placesNear, type Hit } from './drawBody';

describe('cluster', () => {
  it('joins neighbours of a family under the first one, and leaves the others apart', () => {
    const at = (id: string, x: number, kind: 'village' | 'npc' = 'village') => ({
      mark: mark({ id, kind }),
      x,
      y: 0,
    });
    const signs = cluster([at('a', 0), at('b', 10), at('c', 100), at('n', 5, 'npc')], 24);
    expect(signs.map((c) => c.members.map((m) => m.id))).toEqual([['a', 'b'], ['c'], ['n']]);
    expect(signs[0]?.x).toBe(0);
  });
});

describe('createLabelSpace', () => {
  it('refuses a name over another', () => {
    const room = createLabelSpace();
    expect(room(0, 0, 50, 10)).toBe(true);
    expect(room(40, 5, 50, 10)).toBe(false);
    expect(room(60, 0, 50, 10)).toBe(true);
  });
});

describe('hitAt', () => {
  const sign = { mark: mark(), x: 50, y: 50, members: [mark()] };
  const hits: Hit[] = [
    { kind: 'cluster', cluster: sign, x: 50, y: 50, r: 10 },
    { kind: 'route', id: 'r', line: [0, 50, 200, 50, 200, 90] },
  ];
  it('takes a sign before the route under it, and nothing further away', () => {
    expect(hitAt(hits, 52, 50)?.kind).toBe('cluster');
    expect(hitAt(hits, 120, 53)?.kind).toBe('route');
    expect(hitAt(hits, 203, 80)?.kind).toBe('route');
    expect(hitAt(hits, 120, 70)).toBeNull();
  });
});

it('gives each power its share of a sign that stands for villages of several', () => {
  const marks = ['a', 'b', 'c', 'd'].map((id) => mark({ id }));
  expect(shares(marks, (m) => (m.id === 'd' ? 'red' : 'blue'))).toEqual([
    { color: 'blue', share: 0.75 },
    { color: 'red', share: 0.25 },
  ]);
});

describe('placesNear', () => {
  const streets = Array.from({ length: 40 }, (_, i) => ({
    id: `${i}`,
    at: directionOf(0, i * 0.002),
    population: 10,
    radius: 500,
  }));
  const near = (metresPerPixel: number) =>
    placesNear(
      { streets, fields: [], radius: 6_000_000 },
      { lat: 0, lon: 0, metresPerPixel },
      { width: 1000, height: 600 },
    ).map((v) => v.id);
  it('gives the few closest to the middle, and none from afar', () => {
    expect(near(5)).toEqual(['0', '1', '2', '3']);
    expect(near(50)).toEqual([]);
  });
});

it('draws people up close whatever the subject, its own things and villages from afar', () => {
  const shown = new Set(['herd'] as const);
  expect(drawnOn('player', shown, 5)).toBe(true);
  expect(drawnOn('npc', shown, 500)).toBe(false);
  expect(drawnOn('herd', shown, 500)).toBe(true);
  expect(drawnOn('village', shown, 500)).toBe(true);
  expect(drawnOn('rock', shown, 5)).toBe(false);
});

it('draws up close a vehicle parked away from every village, by itself', () => {
  const camera = { lat: 0, lon: 0, metresPerPixel: 0.5 };
  const view = { width: 800, height: 600 };
  const at = directionOf(0, 0);
  const scene = { streets: [], fields: [], radius: 6e6, parked: [{ id: 'truck', at }] };
  expect(placesNear(scene, camera, view)).toEqual([{ id: 'truck', at, field: false, alone: true }]);
});
