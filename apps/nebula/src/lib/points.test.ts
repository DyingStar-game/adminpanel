import { expect, it } from 'vitest';
import { pointAt } from './points';

it('gives the nearest point, before now as after', () => {
  const points = [{ hour: -4 }, { hour: -2 }, { hour: 0 }, { hour: 3 }];
  expect(pointAt(points, -2.9)).toEqual({ hour: -2 });
  expect(pointAt(points, 9)).toEqual({ hour: 3 });
  expect(pointAt([], 0)).toBeUndefined();
});
