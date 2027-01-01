import { describe, expect, it } from 'vitest';
import type { Item } from '@dyingstar-admin/schemas';
import { MAX_SURROUNDINGS, surroundings } from './surroundings';

const RADIUS = 6_000_000;
/** On the equator at longitude 0, up is +X, east is -Z and north is +Y (`directionOf`). */
const item = (uuid: string, east: number, north: number, data = {}): Item => ({
  object_type: 'simple_building',
  object_uuid: uuid,
  object_data: {
    parent_id: 'body',
    name: uuid,
    scenename: 'scenes/house.tscn',
    position: { x: RADIUS, y: north, z: -east },
    ...data,
  },
});
const here = { lat: 0, lon: 0, radius: 500 };

describe('surroundings', () => {
  it('gives what is within reach, nearest first, in metres east and south', () => {
    const { items, total } = surroundings(
      [item('far', 0, 900), item('north', 0, 300), item('east', 40, 0)],
      here,
    );
    expect(total).toBe(2);
    expect(items.map((i) => i.object_uuid)).toEqual(['east', 'north']);
    expect(items[0]).toMatchObject({ x: 40, z: 0, scene: 'scenes/house.tscn' });
    expect(items[1]).toMatchObject({ x: 0, z: -300 });
    expect(items[0]?.distance).toBeCloseTo(RADIUS, 0);
  });

  it('turns from the scene’s +X, east being 0 and north a quarter', () => {
    const turnOf = (rotation: object) =>
      surroundings([item('a', 0, 0, { rotation })], here).items[0]?.turn;
    // +X of the scene lies along -Z of the body: due east.
    expect(turnOf({ x: 0, y: Math.PI / 2, z: 0 })).toBeCloseTo(0, 3);
    // Along +Y: due north.
    expect(turnOf({ x: 0, y: 0, z: Math.PI / 2 })).toBeCloseTo(Math.PI / 2, 3);
  });

  it('leaves out the other side of the body, and what has no place', () => {
    const behind = item('behind', 0, 0, { position: { x: -RADIUS, y: 0, z: 0 } });
    const nowhere = item('nowhere', 0, 0, { position: undefined });
    const centre = item('centre', 0, 0, { position: { x: 0, y: 0, z: 0 } });
    expect(surroundings([behind, nowhere, centre], here).total).toBe(0);
  });

  it('keeps the homes of a block, and the nearest of too many', () => {
    const block = item('block', 0, 0, { rows: 2, cols: 6, floors: 3 });
    const village = item('village', 9, 0, { spawn_scene: 'scenes/plan.tscn' });
    expect(surroundings([village], here).items[0]?.layout).toBe('scenes/plan.tscn');
    const crowd = Array.from({ length: MAX_SURROUNDINGS + 5 }, (_, i) =>
      item(`${i}`, 1 + i / 100, 0),
    );
    const { items, total } = surroundings([...crowd, block], here);
    expect(total).toBe(MAX_SURROUNDINGS + 6);
    expect(items).toHaveLength(MAX_SURROUNDINGS);
    expect(items[0]).toMatchObject({ object_uuid: 'block', homes: [2, 6, 3] });
  });

  it('says what a rock is made of and holds, and nothing of the kind elsewhere', () => {
    const rock = { ground_color: 'D64398', mineral_id: 'gold' };
    const rocksOf = (data: object) => surroundings([item('r', 0, 0, data)], here).items[0]?.rock;
    expect(rocksOf(rock)).toEqual({ color: '#d64398', mineral: 'gold' });
    expect(rocksOf({ ...rock, ground_color: 'pink' })).toEqual({ color: null, mineral: 'gold' });
    expect(rocksOf({})).toBeUndefined();
  });

  it('says who sits in a vehicle, and nothing of free seats', () => {
    const seatsOf = (seats: object) =>
      surroundings([item('t', 0, 0, { seats })], here).items[0]?.seats;
    expect(seatsOf({ seat_driver: 'me', seat_passenger: '' })).toEqual({ seat_driver: 'me' });
    expect(seatsOf({ seat_driver: '' })).toBeUndefined();
  });

  it('gives the alarm of a village once it has been raised', () => {
    const alarmOf = (data: object) => surroundings([item('v', 0, 0, data)], here).items[0]?.alarm;
    expect(alarmOf({ alarm: 'off', alarm_since: 5 })).toEqual({ state: 'off', since: 5 });
    expect(alarmOf({ alarm: 'off', alarm_since: 0 })).toBeUndefined();
  });

  it('gives what a mine’s plan follows from, once the game drew its seed', () => {
    const mineOf = (data: object) =>
      surroundings([item('m', 0, 0, { type: 'mine', ...data })], here).items[0]?.mine;
    expect(mineOf({ seed: 7, gallery_max_m: { '0': 20 } })).toEqual({
      seed: 7,
      style: '',
      faces: {},
      limits: { '0': 20 },
    });
    expect(mineOf({ seed: 0 })).toBeUndefined();
  });

  it('gives a village’s crowd as the game shares it, and none before it is peopled', () => {
    const crowdOf = (data: object) => surroundings([item('v', 0, 0, data)], here).items[0]?.crowd;
    const wire = {
      crowd_seed: '0:v',
      crowd_size: 14800,
      crowd_cap: 6000,
      crowd_rules: '30.0;22.0;0.06;0;0;63,109;1.5;1797618830;1486;0.04',
      crowd_held: '109,7',
    };
    expect(crowdOf(wire)).toEqual({
      seed: '0:v',
      size: 14800,
      shown: 6000,
      curfew: 22,
      settled: 0.06,
      shift: 1.5,
      held: [109, 7],
    });
    expect(crowdOf({ crowd_seed: '0:v', crowd_size: 900 })).toMatchObject({ shown: 300, held: [] });
    expect(crowdOf({ crowd_seed: '', crowd_size: 0 })).toBeUndefined();
  });
});
