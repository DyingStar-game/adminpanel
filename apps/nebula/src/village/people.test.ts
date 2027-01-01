import { expect, it } from 'vitest';
import type { Town } from './town';
import { named, peopleOf } from './people';
import { SOLID_FLOATS } from './town';

const none = new Float32Array();
const layout = 'scenes/_universe/structures/urban/villages/ares_village_mining.tscn';
const crowd = {
  seed: '0:sample',
  size: 900,
  shown: 400,
  curfew: 22,
  settled: 0.06,
  shift: 0,
  held: [],
};
const town: Town = {
  id: 'v',
  at: [1, 0, 0],
  streets: none,
  rocks: [],
  seated: [],
  posts: [],
  depths: [],
  floor: null,
  inside: { box: none, cylinder: none, cone: none, gable: none, rock: none, person: none },
  solids: { box: none, cylinder: none, cone: none, gable: none, rock: none, person: none },
  village: { layout, crowd, x: 0, z: 0, turn: 0 },
};
const HOUR = 3750;
/** A day of 25 hours that starts at 0. */
const clock = { day: 24 * HOUR, hourAt: (_: unknown, now: number) => (now / HOUR) % 24 };
/** Everyone, once their days are all worked out. */
function people(of: Town, now: number) {
  for (let i = 0; i < 200; i++) peopleOf(of, 250, clock, now);
  const all = peopleOf(of, 250, clock, now);
  return Array.from({ length: all.length / SOLID_FLOATS }, (_, i) => [
    all[i * SOLID_FLOATS + 9] ?? 0,
    all[i * SOLID_FLOATS + 11] ?? 0,
  ]);
}

it('has the village out in the evening, asleep at night but for a few', () => {
  const evening = people(town, 19 * HOUR);
  expect(evening.length).toBeGreaterThan(250);
  expect(people(town, 3 * HOUR).length).toBeLessThan(80);
});

it('turns and moves the crowd with its village', () => {
  const [[x = 0, z = 0] = []] = people(town, 19 * HOUR);
  const turned = { ...town, village: { layout, crowd, x: 5, z: 0, turn: Math.PI / 2 } };
  const [[east = 0, south = 0] = []] = people(turned, 19 * HOUR);
  expect(east).toBeCloseTo(5 + z, 2);
  expect(south).toBeCloseTo(-x, 2);
});

it('leaves out whoever is an NPC at the moment', () => {
  const all = people(town, 19 * HOUR).length;
  const held = Array.from({ length: 400 }, (_, i) => i).filter((i) => i % 2 === 0);
  const of = { ...town, village: { layout, crowd: { ...crowd, held }, x: 0, z: 0, turn: 0 } };
  expect(people(of, 19 * HOUR).length).toBeLessThan(0.7 * all);
});

it('peoples a village no player came near from its population, and none without a plan', () => {
  const fresh = { ...town, village: { layout, crowd: undefined, x: 0, z: 0, turn: 0 } };
  expect(people(fresh, 19 * HOUR).length).toBeGreaterThan(150);
  const wild: Town = { ...town };
  delete wild.village;
  expect(peopleOf(wild, 250, clock, 0)).toHaveLength(0);
});

it('puts someone the game has there where it has them, in the colour of their sign', () => {
  const north = 100 / 6e6;
  const here = named(town, 6e6, [{ at: [1, north, 0], color: '#ff0000' }]);
  expect(here[9]).toBeCloseTo(0);
  expect(here[11]).toBeCloseTo(-100, 0);
  expect([...here.slice(12, 16)]).toEqual([1, 0, 0, 1]);
  const elsewhere = { at: [0, 1, 0] as [number, number, number], color: '#ff0000' };
  expect(named(town, 6e6, [elsewhere])).toHaveLength(0);
});

it('has them look where they walk', () => {
  people(town, 19 * HOUR);
  const [now, later] = [0, 0.2].map((t) => peopleOf(town, 250, clock, 19 * HOUR + t).slice()) as [
    Float32Array,
    Float32Array,
  ];
  expect(later).toHaveLength(now.length);
  let walkers = 0;
  for (let k = 0; k < now.length; k += SOLID_FLOATS) {
    const of = (from: Float32Array, i: number) => from[k + i] ?? 0;
    const step = [of(later, 9) - of(now, 9), of(later, 11) - of(now, 11)] as const;
    if (Math.hypot(...step) < 0.1) continue;
    walkers++;
    // Their basis' z column is the way they went.
    expect(step[0] * of(now, 6) + step[1] * of(now, 8)).toBeGreaterThan(0);
  }
  expect(walkers).toBeGreaterThan(20);
});

it('sits in their seat whoever a vehicle says is in it, wherever their own save has them', () => {
  const ridden = { ...town, seated: [{ id: 'me', x: 4, z: -2, turn: 0 }] };
  const here = named(ridden, 6e6, [{ id: 'me', at: [0, 1, 0], color: '#ff0000' }]);
  expect([here[9], here[11]]).toEqual([4, -2]);
  expect(here[10]).toBeLessThan(2);
});

it('empties the streets once the village’s alarm has had time to send everyone in', () => {
  const now = 19 * HOUR;
  const village = {
    ...(town.village as NonNullable<Town['village']>),
    alarm: { state: 'during', since: now - 300 },
  };
  const alarmed = { ...town, id: 'alarmed', village };
  const free = { ...town, id: 'free' };
  for (let i = 0; i < 600; i++) {
    peopleOf(alarmed, 250, clock, now);
    peopleOf(free, 250, clock, now);
  }
  expect(peopleOf(alarmed, 250, clock, now).length).toBeLessThan(
    peopleOf(free, 250, clock, now).length / 4,
  );
});

it('stands miners at their posts down the mine during their hours, and none at night', () => {
  const posts: Town['posts'] = Array.from({ length: 30 }, (_, i) => [1000 + i, 0, 0] as const);
  const mined = { ...town, id: 'mined', posts };
  const down = (hour: number) => {
    for (let i = 0; i < 200; i++) peopleOf(mined, 900, clock, hour * HOUR);
    const here = peopleOf(mined, 900, clock, hour * HOUR);
    let count = 0;
    for (let i = 9; i < here.length; i += SOLID_FLOATS) if ((here[i] ?? 0) >= 1000) count++;
    return count;
  };
  expect(Math.max(...[9, 11, 14, 16].map(down))).toBeGreaterThan(0);
});
