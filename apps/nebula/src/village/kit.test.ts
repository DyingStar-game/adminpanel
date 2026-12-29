import { expect, it } from 'vitest';
import { KIT, SHAPES, solidsOf, upright } from './kit';

it('reads every shape of the game the script wrote', () => {
  expect(KIT.shapes).toEqual([...SHAPES]);
  const scenes = Object.keys(KIT.buildings);
  expect(scenes.length).toBeGreaterThan(50);
  for (const scene of scenes) {
    for (const { matrix, tone } of solidsOf(scene)) {
      expect(matrix, scene).toHaveLength(12);
      expect(matrix.every(Number.isFinite), scene).toBe(true);
      expect(tone).toMatch(/^#[0-9a-f]{6}$/);
    }
  }
});

it('stacks as many rooms as a block of homes has, and never without end', () => {
  const rooms = solidsOf('any', [2, 6, 3]);
  expect(rooms).toHaveLength(36);
  expect(Math.max(...rooms.map((r) => r.matrix[10] ?? 0))).toBeCloseTo(6.5);
  expect(solidsOf('any', [1000, 1000, 1000]).length).toBeLessThan(1000);
});

it('knows nothing of a scene without a shape', () => {
  expect(solidsOf('scenes/unknown.tscn')).toEqual([]);
  expect(solidsOf(null)).toEqual([]);
});

it('turns from east towards north, as the game reads from above', () => {
  // A quarter: what pointed east (+x) points north (-z).
  const [x, , z] = upright([0, 0, 0], [1, 1, 1], Math.PI / 2);
  expect(x).toBeCloseTo(0);
  expect(z).toBeCloseTo(-1);
});
