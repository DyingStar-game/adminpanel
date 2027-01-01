import { expect, it } from 'vitest';
import { mineFloors } from './floors';

const mine = { seed: 1, style: '', faces: {}, limits: {} };

it('lays the shaft, the stations and what is dug; more once mined, nothing without a seed', () => {
  const floors = mineFloors(mine);
  expect(floors[0]?.shape).toBe('cylinder');
  expect(floors.length).toBeGreaterThan(5);
  expect(mineFloors({ ...mine, faces: { '0': 100 } }).length).toBeGreaterThan(floors.length);
  expect(mineFloors({ ...mine, seed: 0 })).toEqual([]);
});
