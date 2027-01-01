import { expect, it } from 'vitest';
import { mineDepths, mineFloors, minePosts } from './floors';

const mine = { seed: 1, style: '', faces: {}, limits: {} };

it('lays the shaft, the stations and what is dug; more once mined, nothing without a seed', () => {
  const floors = mineFloors(mine);
  expect(floors[0]?.shape).toBe('cylinder');
  expect(floors.length).toBeGreaterThan(5);
  expect(mineFloors({ ...mine, faces: { '0': 100 } }).length).toBeGreaterThan(floors.length);
  expect(mineFloors({ ...mine, seed: 0 })).toEqual([]);
});

it('lays one level alone when asked, and tells how deep each lies', () => {
  const depths = mineDepths(mine);
  expect(depths[0]).toBe(40);
  expect(mineFloors(mine, 0).length).toBeLessThan(mineFloors(mine).length);
  expect(new Set(minePosts(mine).map(([, , level]) => level)).size).toBe(depths.length);
});
