import { expect, it } from 'vitest';
import type { Town } from './town';
import { named, peopleOf } from './people';
import { SOLID_FLOATS } from './town';

const none = new Float32Array();
const town: Town = {
  id: 'v',
  at: [1, 0, 0],
  streets: none,
  rocks: [],
  inside: { box: none, cylinder: none, cone: none, gable: none, rock: none, person: none },
  solids: { box: none, cylinder: none, cone: none, gable: none, rock: none, person: none },
  walks: [
    {
      width: 10,
      points: [
        [0, 0],
        [100, 0],
        [100, 50],
      ],
    },
  ],
};
const places = (people: Float32Array) =>
  Array.from({ length: people.length / SOLID_FLOATS }, (_, i) => [
    people[i * SOLID_FLOATS + 9] ?? 0,
    people[i * SOLID_FLOATS + 11] ?? 0,
  ]);

it('keeps people beside the streets, and walking', () => {
  const now = places(peopleOf(town, 250, 0, 0.2));
  expect(now.length).toBeGreaterThan(5);
  for (const [x = 0, z = 0] of now) {
    expect(x).toBeGreaterThan(-8);
    expect(x).toBeLessThan(108);
    expect(z).toBeGreaterThan(-8);
    expect(z).toBeLessThan(58);
  }
  const later = places(peopleOf(town, 250, 5, 0.2));
  const steps = now.map(([x = 0, z = 0], i) =>
    Math.hypot((later[i]?.[0] ?? 0) - x, (later[i]?.[1] ?? 0) - z),
  );
  expect(Math.max(...steps)).toBeLessThan(20);
  expect(Math.max(...steps)).toBeGreaterThan(3);
});

it('has nobody where there is no street', () => {
  expect(peopleOf({ ...town, walks: [] }, 250, 0, 1)).toHaveLength(0);
});

it('puts someone the game has there where it has them, in the colour of their sign', () => {
  const north = 100 / 6e6;
  const here = named(town, 6e6, [{ at: [1, north, 0], color: '#ff0000' }], 0.2);
  expect(here[9]).toBeCloseTo(0);
  expect(here[11]).toBeCloseTo(-100, 0);
  expect([...here.slice(12, 16)]).toEqual([1, 0, 0, 1]);
  const elsewhere = { at: [0, 1, 0] as [number, number, number], color: '#ff0000' };
  expect(named(town, 6e6, [elsewhere], 0.2)).toHaveLength(0);
});

it('has them look where they walk', () => {
  const [now, later] = [0, 0.5].map((t) => peopleOf(town, 250, t, 0.2)) as [
    Float32Array,
    Float32Array,
  ];
  // The first, unless a corner was turned: their basis' z column is the way they went.
  const step = [9, 11].map((k) => (later[k] ?? 0) - (now[k] ?? 0));
  const looks = [6, 8].map((k) => now[k] ?? 0);
  const along = (step[0] ?? 0) * (looks[0] ?? 0) + (step[1] ?? 0) * (looks[1] ?? 0);
  expect(along).toBeGreaterThan(0);
});
