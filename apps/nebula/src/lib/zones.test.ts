import { expect, it } from 'vitest';
import type { V } from '@dyingstar-admin/schemas';
import { placeUnder, zoneSpots } from './zones';

const R = 6e6;
const centres = new Map<string, V>([
  ['a', [1, 0, 0]],
  ['b', [0, 0, 1]],
]);
const zone = {
  id: 'z',
  code: 'poi:z',
  name: 'Square',
  placeId: 'a',
  ownerId: 'o',
  eastM: 300,
  northM: -400,
  radiusM: 30,
  drawn: true,
};

it('puts a zone where its village says, and reads the same metres back', () => {
  const [spot] = zoneSpots([zone, { ...zone, id: 'lost', placeId: 'elsewhere' }], centres, R);
  expect(spot).toMatchObject({ id: 'z', radiusM: 30 });
  if (!spot) return;
  const places = [
    { placeId: 'a', radiusM: 1000 },
    { placeId: 'b', radiusM: 1000 },
  ];
  expect(placeUnder(spot.at, places, centres, R)).toMatchObject({
    placeId: 'a',
    eastM: 300,
    northM: -400,
  });
  // Out of the village, it belongs to nobody.
  expect(placeUnder(spot.at, [{ placeId: 'a', radiusM: 499 }], centres, R)).toBeNull();
});
