import { expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { onLevel } from './levels';
import type { Mark } from './marks';

const mark = (id: string, kind: Mark['kind'], height: number, lat = 0): Mark => ({
  id,
  kind,
  objectType: kind === 'player' ? 'player' : 'mine',
  name: id,
  at: directionOf(lat, 0),
  height,
});
const marks = [
  mark('mine', 'mine', 100),
  mark('up', 'player', 101),
  mark('down', 'player', 60),
  mark('deep', 'player', -20),
  mark('away', 'player', 101, 10),
];

it('keeps of a mine those on the level chosen, and everyone away from it', () => {
  expect(onLevel(marks, null, [40, 120], 6e6)).toBe(marks);
  expect(onLevel(marks, 0, [40, 120], 6e6).map((m) => m.id)).toEqual(['mine', 'down', 'away']);
  expect(onLevel(marks, 1, [40, 120], 6e6).map((m) => m.id)).toEqual(['mine', 'deep', 'away']);
});
