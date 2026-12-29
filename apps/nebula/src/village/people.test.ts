import { expect, it } from 'vitest';
import type { Town } from './town';
import { peopleOf } from './people';
import { SOLID_FLOATS } from './town';

const none = new Float32Array();
const town: Town = {
  id: 'v',
  at: [1, 0, 0],
  streets: none,
  solids: { box: none, cylinder: none, cone: none, gable: none },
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
