import { expect, it } from 'vitest';
import { caveTown } from './caveTown';

it('opens a cave under its mouth, at its true depth', () => {
  const town = caveTown({
    planet: 'tarsis_3',
    id: 'one',
    name: 'Grotte 1',
    entrance: [0, 1000, 0],
    rooms: [{ name: 'Niche', at: [30, 980, 0], radius: 5 }],
    galleries: [
      {
        width: 4,
        points: [
          [0, 1000, 0],
          [30, 980, 0],
        ],
      },
    ],
  });
  expect(town).toMatchObject({ id: 'cave:one', at: [0, 1, 0], cave: true });
  const heights = town.solids.box.filter((_, i) => i % 16 === 10);
  expect(Math.min(...heights)).toBeLessThan(-15);
  expect(town.below?.(-12)).toBe(-12);
});
