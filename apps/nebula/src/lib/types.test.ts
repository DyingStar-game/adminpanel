import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { BodyMapResponse } from '@dyingstar-admin/schemas';
import { en } from '~/i18n/en';
import { factsOf } from './facts';
import { buildMarks } from './marks';

/** The game's own list, brought up to date from its repository (`make definitions-update`). */
const { definitions } = JSON.parse(
  readFileSync('apps/bff/src/definitions/fallback.json', 'utf8'),
) as { definitions: { type: string }[] };

it('has a name for every object of the game', () => {
  expect(definitions.length).toBeGreaterThan(30);
  expect(definitions.map((d) => d.type).filter((type) => !(type in en.types))).toEqual([]);
});

it('signs lava, dust and discoveries, and leaves the sky to the weather', () => {
  const point = { name: null, lat: 0, lon: 0, altitude: 0, via: null, x: 0, y: 0 };
  const types = ['lava_flow', 'dust_wall', 'discovery', 'vehicle_lift', 'weather_system'];
  const map = {
    points: types.map((object_type) => ({ ...point, object_type, object_uuid: object_type })),
    inOrbit: [],
  } as unknown as BodyMapResponse;
  expect(buildMarks(map, undefined, new Map()).map((m) => m.kind)).toEqual([
    'lava',
    'storm',
    'discovery',
    'object',
  ]);
});

it('tells what each new object is about', () => {
  const values = (type: string, data: unknown) =>
    factsOf(type, data, 'en').figures.map((f) => f.value);
  expect(values('dust_devil', { wind_m_s: 10, height_m: 1540.4, radius_m: 50 })).toEqual([
    '36 km/h',
    '1,540 m',
    '100 m',
  ]);
  expect(values('dust_wall', { speed_m_s: 20, height_m: 900, length_m: 40_000 })).toHaveLength(3);
  expect(values('vehicle_lift', { descent_depth: 565.9, stop_depths: [40, 115] })).toEqual([
    '566 m',
    '2',
  ]);
  expect(values('mine', { faces: { a: 1, b: 2 } })).toEqual(['2']);
  expect(values('storage_area', { size: { x: 20, y: 30 } })).toEqual(['20 × 30 m']);
  expect(values('shelf', { shelf_slots_occupied: [true, false, false] })).toEqual(['1 / 3']);
  expect(factsOf('lava_flow', { field_radius_m: 200 }, 'en')).toMatchObject({
    sentence: 'facts.lava',
    figures: [{ value: '400 m' }],
  });
  expect(factsOf('discovery', { status: 'pending', proposed_name: 'Echo' }, 'en')).toMatchObject({
    name: 'Echo',
    sentence: 'facts.pending',
  });
  expect(factsOf('ld_prefab', { label: 'Houses/Door', items: [1, 2] }, 'en')).toMatchObject({
    name: 'Houses/Door',
    figures: [{ value: '2' }],
  });
});

it('says who is offline only when who is in game is known', () => {
  const lives = (npc: boolean, known?: ReadonlyMap<string, 'online'>) => {
    const someone = { object_uuid: 'x', object_type: 'player', name: null, lat: 0, lon: 0, npc };
    const map = { points: [someone], inOrbit: [] } as unknown as BodyMapResponse;
    return buildMarks(map, undefined, known, undefined, known).map((m) => m.live);
  };
  expect([lives(true), lives(false)]).toEqual([[undefined], [undefined]]);
  expect([lives(true, new Map()), lives(false, new Map())]).toEqual([[false], [false]]);
  expect(lives(true, new Map([['x', 'online']]))).toEqual([true]);
});
