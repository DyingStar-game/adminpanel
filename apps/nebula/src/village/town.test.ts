import { describe, expect, it } from 'vitest';
import type { Standing } from '@dyingstar-admin/schemas';
import { KIT } from './kit';
import { buildTown, SOLID_FLOATS, STREET_FLOATS } from './town';

const SCHOOL = 'scenes/_universe/structures/buildings/civic/school.tscn';
const [PLAN = ''] = Object.keys(KIT.layouts);
const standing = (over: Partial<Standing>): Standing => ({
  object_uuid: 'x',
  object_type: 'simple_building',
  name: null,
  scene: SCHOOL,
  x: 0,
  z: 0,
  distance: 6e6,
  turn: 0,
  ...over,
});
const village = standing({ object_uuid: 'v', scene: null, layout: PLAN });
const count = (town: ReturnType<typeof buildTown>) =>
  Object.values(town.solids).reduce((n, s) => n + s.length / SOLID_FLOATS, 0);

describe('buildTown', () => {
  it('puts each building where the game has it, turned as it is', () => {
    const { solids } = buildTown('v', [1, 0, 0], [standing({ x: 100, z: -40, turn: Math.PI / 2 })]);
    const [ax, , az] = solids.box;
    // The school is 36 m wide: its width now runs north.
    expect(ax).toBeCloseTo(0);
    expect(az).toBeCloseTo(-36);
    expect([...solids.box.slice(9, 12)].map(Math.round)).toEqual([100, 3, -40]);
  });

  it('draws the streets of the plan, and what the game has yet to place, paler', () => {
    const planned = buildTown('v', [1, 0, 0], [village]);
    const built = buildTown('v', [1, 0, 0], [village, standing({ x: 10 })]);
    expect(planned.streets.length).toBeGreaterThan(0);
    expect(planned.streets.length % (3 * STREET_FLOATS)).toBe(0);
    expect(planned.streets).toEqual(built.streets);
    expect(count(planned)).toBeGreaterThan(count(built));
    const last = planned.solids.box.at(-1) ?? 0;
    expect(last).toBeGreaterThan(0);
    expect(last).toBeLessThan(1);
    expect(built.solids.box[SOLID_FLOATS - 1]).toBe(1);
  });

  it('is empty without a plan nor a known building', () => {
    const town = buildTown('v', [1, 0, 0], [standing({ scene: 'unknown' })]);
    expect(count(town)).toBe(0);
    expect(town.streets).toHaveLength(0);
  });

  it('draws a rock with what it holds, and lets it be picked', () => {
    const scene = 'scenes/_universe/environment/terrain/rocks/rock_mining_sm.tscn';
    const rock = { color: '#d64398', mineral: 'gold' };
    const town = buildTown('v', [1, 0, 0], [standing({ scene, x: 60, rock })]);
    // The stone, then its vein.
    expect(town.solids.rock).toHaveLength(2 * SOLID_FLOATS);
    expect(town.rocks).toMatchObject([{ id: 'x', mineral: 'gold' }]);
    expect(town.rocks[0]?.at[2]).toBeCloseTo(-60 / 6e6);
    const barren = standing({ scene, rock: { ...rock, mineral: null } });
    expect(buildTown('v', [1, 0, 0], [barren]).solids.rock).toHaveLength(SOLID_FLOATS);
  });
});
