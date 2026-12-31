import { expect, it } from 'vitest';
import type { Item } from '@dyingstar-admin/schemas';
import { placeThrough } from './usePicked';

const thing = (x: number, y: number, z: number, turn = 0): Item => ({
  object_type: 'box',
  object_uuid: `${x}/${y}/${z}`,
  object_data: { position: { x, y, z }, rotation: { x: 0, y: turn, z: 0 } },
});

it('places a box on a shelf, in a building, on the body', () => {
  const at = placeThrough(thing(1, 0, 0), [thing(1000, 0, 0, Math.PI / 2), thing(0, 5, 0)]);
  expect(at.map(Math.round)).toEqual([1000, 5, -1]);
  expect(placeThrough(thing(7, 8, 9), [])).toEqual([7, 8, 9]);
});
