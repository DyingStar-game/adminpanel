import { expect, it } from 'vitest';
import { dugSolids, type Tunnel } from './dug';

const way = (a: Tunnel['a'], b: Tunnel['b']): Tunnel => ({
  a,
  b,
  half: 3,
  floor: '#111111',
  wall: '#222222',
});
const walls = (tunnels: Tunnel[]) =>
  dugSolids(tunnels, 2.5).filter((solid) => solid.tone === '#222222');

it('walls a passage round, and opens it where another joins', () => {
  const along = way([0, 0, 0], [40, 0, 0]);
  const across = way([20, 0, 0], [20, 0, 30]);
  const alone = walls([along]).length + walls([across]).length;
  expect(walls([along]).length).toBeGreaterThan(20);
  expect(walls([along, across]).length).toBeLessThan(alone);
  // A level below does not open it.
  expect(walls([along, way([20, -16, 0], [20, -16, 30])]).length).toBe(alone);
  // No wall stands in the mouth of the side passage.
  const blocking = walls([along, across]).filter(
    ({ matrix }) => Math.abs((matrix[9] ?? 0) - 20) < 2 && Math.abs((matrix[11] ?? 0) - 3.4) < 1,
  );
  expect(blocking).toEqual([]);
});
