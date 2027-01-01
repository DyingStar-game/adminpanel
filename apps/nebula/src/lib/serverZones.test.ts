import { expect, it } from 'vitest';
import { borders, middleOf } from './serverZones';

const half = {
  planet: 'tarsis_3',
  bounds: { min_x: 0, max_x: 2000, min_y: -2000, max_y: 2000, min_z: -2000, max_z: 2000 },
};

it('draws the border where the box cuts the ground', () => {
  const runs = borders(half, 1000);
  expect(runs.flat().every((point) => Math.abs(point[0]) < 1e-9)).toBe(true);
  expect(runs.flat().length).toBeGreaterThan(300);
  expect(middleOf(half, 1000)).toEqual([1, 0, 0]);
});

it('has no border for a whole planet', () => {
  expect(borders({ planet: 'tarsis_3', bounds: null }, 1000)).toEqual([]);
});
