import { expect, it } from 'vitest';
import { solidsOf } from './kit';
import { vehicleOf } from './vehicle';
import VEHICLES from './vehicles.json';

const TRUCK = 'scenes/_universe/vehicles/ground/trucks/truck.tscn';

it('is as large as the model of the game, wheels on the ground', () => {
  const solids = solidsOf(TRUCK);
  expect(solids).toEqual(vehicleOf(TRUCK));
  const ends = (axis: number, half: number) =>
    solids.map(({ matrix: m }) => (m[9 + axis] ?? 0) + (half * Math.abs(m[axis * 4] ?? 0)) / 2);
  const { min, max } = VEHICLES[TRUCK];
  expect(Math.max(...ends(2, 1)) - Math.min(...ends(2, -1))).toBeCloseTo(
    Number(max[2]) - Number(min[2]),
    1,
  );
  expect(Math.min(...ends(1, -1))).toBeCloseTo(0, 5);
  expect(vehicleOf('scenes/other.tscn')).toBeNull();
});
