import { expect, it } from 'vitest';
import type { Cave } from '@dyingstar-admin/contracts/universesimulator';
import { inCave } from './caves';

const cave: Cave = {
  id: 'one',
  name: 'Grotte 1',
  planet: 'tarsis_3',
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
};

it('says the room or the gallery one is in, and how deep', () => {
  expect(inCave([cave], [31, 979, 0])).toMatchObject({ room: { name: 'Niche' } });
  expect(inCave([cave], [15, 990, 0])).toMatchObject({ room: null, depth: expect.closeTo(9.9, 1) });
  // Straight above, on the ground: not in it.
  expect(inCave([cave], [30, 1000, 0])).toBeNull();
});
