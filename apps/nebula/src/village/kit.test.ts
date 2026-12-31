import { expect, it } from 'vitest';
import { insideOf, KIT, SHAPES, solidsOf, upright } from './kit';

it('reads every shape of the game the script wrote', () => {
  // The kit names a shape by its rank: its own come first.
  expect(SHAPES.slice(0, KIT.shapes.length)).toEqual(KIT.shapes);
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

it('furnishes each home within its walls, whichever way it faces', () => {
  const inside = insideOf('any', [2, 3, 2]);
  const parts = inside.length / 12;
  expect(parts).toBeGreaterThan(3);
  for (const { matrix } of inside) {
    const [x = 0, y = 0, z = 0] = matrix.slice(9);
    expect(x).toBeLessThan(0.2);
    expect(x).toBeGreaterThan(-12.4);
    expect(z).toBeGreaterThan(-0.2);
    expect(z).toBeLessThan(8);
    expect(y).toBeLessThan(5.3);
  }
});

it('gives a floor to what one can be in, and only to that', () => {
  const school = 'scenes/_universe/structures/buildings/civic/school.tscn';
  expect(insideOf(school)).toHaveLength(1);
  expect(insideOf('scenes/_universe/structures/buildings/teleporter/none.tscn')).toEqual([]);
});
