import { expect, it } from 'vitest';
import { dot, type V } from '@dyingstar-admin/schemas';
import { mark } from '~/test/fixtures';
import { facingOf, groundUnder, NOWHERE, placement } from './placing';

const R = 6e6;
const at: V = [0, 0, 1];
const spot = { ...NOWHERE, at };

it('takes the height of the closest thing on the ground', () => {
  const marks = [
    mark({ id: 'far', at: [1, 0, 0], altitude: 900 }),
    mark({ id: 'near', at: [0, 1e-5, 1], altitude: 12 }),
    // Inside a building, or in orbit: it says nothing of the ground.
    mark({ id: 'inside', at }),
  ];
  expect(groundUnder(marks, at, R)).toMatchObject({ altitude: 12 });
  expect(groundUnder(marks, at, R)?.distance).toBeCloseTo(60, 0);
  expect(groundUnder(marks, at, R, 'near')?.altitude).toBe(900);
  expect(groundUnder([], at, R)).toBeNull();
});

it('stands a new thing upright, a little over the ground, and turns it', () => {
  const preset = placement(spot, 'planet', R, null, null);
  expect(preset).toMatchObject({ parentId: 'planet', position: { x: 0, y: 0, z: R + 0.5 } });
  if (!preset) return;
  // North first, then east once turned to its right.
  expect(dot(facingOf(preset), [0, 1, 0])).toBeCloseTo(1, 3);
  const right = placement({ ...spot, turn: 90, lift: 2 }, 'planet', R, null, null);
  expect(right?.position.z).toBe(R + 2.5);
  if (right) expect(dot(facingOf(right), [1, 0, 0])).toBeCloseTo(1, 3);
  expect(placement(NOWHERE, 'planet', R, null, null)).toBeNull();
});
