import { expect, it } from 'vitest';
import { network, past, stock, village } from '~/test/fixtures';
import { frameOf, longestDry, networkAt, pastCurves, shortages } from './past';

const a = village('a', [stock({ available: 100, held: 5, netFlowPerHour: -10 })]);
const b = village('b', [stock()]);
const today = network({ villages: [a, b], activeLegs: [{ id: 'l' }] as never });
const days = past({ a: [0, 40, 80], b: [60, null, 60] });

it('puts back what the villages held, with the needs of today and nothing on the road', () => {
  const then = networkAt(today, days, 1);
  expect(then.villages[0]).toMatchObject({
    population: 300,
    stocks: [{ available: 40, held: 0, minThreshold: 50, autonomyHours: 4 }],
  });
  expect(then.villages[1]?.stocks).toEqual([]);
  expect(then.activeLegs).toEqual([]);
  // A village that did not exist held nothing one knows of.
  expect(
    networkAt(network({ villages: [village('new', [stock()])] }), days, 0).villages[0],
  ).toMatchObject({ population: 0, stocks: [] });
});

it('counts the villages short of something at each instant', () => {
  expect(shortages(today, days)).toEqual([1, 1, 0]);
  expect(shortages(today, days, 'other')).toEqual([0, 0, 0]);
  expect(shortages(today, past({ a: [null, 9, 90] }))).toEqual([null, 1, 0]);
});

it('stands at the last instant unless told, never past it', () => {
  expect(frameOf(days, { days: 3, frame: null })).toBe(2);
  expect(frameOf(days, { days: 3, frame: 1 })).toBe(1);
  expect(frameOf(days, { days: 1, frame: 90 })).toBe(2);
});

it('draws what a village needs, then its people, leaving out what is not known', () => {
  const curves = pastCurves(a, days);
  expect(curves).toEqual([
    {
      resourceId: 'ore',
      points: [
        { hour: -4, value: 0 },
        { hour: -2, value: 40 },
        { hour: 0, value: 80 },
      ],
    },
    {
      resourceId: null,
      points: [
        { hour: -2, value: 300 },
        { hour: 0, value: 400 },
      ],
    },
  ]);
  expect(longestDry(curves, days)).toEqual({ resourceId: 'ore', hours: 2 });
  expect(longestDry(pastCurves(b, days), days)).toBeNull();
});
