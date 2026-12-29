import { describe, expect, it } from 'vitest';
import { zVillageLever } from '@dyingstar-admin/contracts/universesimulator';
import { forecast, forecastPoint as point } from '~/test/fixtures';
import { changed, curvesOf, deliveryScale, LEVERS, outlook, pointAt, valueOf } from './forecast';

const burning = [{ resourceId: 'ingot', ratePerHour: -500, available: 1000, capacity: null }];

describe('the sliders', () => {
  it('has one for every setting the simulator can try', () => {
    expect(LEVERS.map((l) => l.key).sort()).toEqual([...zVillageLever.options].sort());
  });

  it('keeps only what differs from today', () => {
    const tried = changed({}, 'pay', 80, 60);
    expect(tried).toEqual({ pay: 80 });
    expect(changed(tried, 'pay', 60, 60)).toEqual({});
  });

  it('goes up to twice what is burnt in a day, by round steps', () => {
    expect(deliveryScale(-500)).toEqual({ max: 24_000, step: 1000 });
    expect(deliveryScale(0)).toEqual({ max: 1, step: 1 });
  });
});

describe('what a forecast says', () => {
  it('draws the work only where something can stop it, the money only where it moves', () => {
    const kinds = (over: Parameters<typeof forecast>[0]) =>
      curvesOf(forecast(over)).map((c) => c.kind);
    expect(kinds({})).toEqual(['fund', 'hardship', 'population']);
    expect(kinds({ goods: burning })).toEqual([
      'stock',
      'activity',
      'fund',
      'hardship',
      'population',
    ]);
    expect(kinds({ paid: false })).toEqual(['population']);
  });

  it('tells first what runs out, from the curve tried when there is one', () => {
    const current = [
      point(0, { stocks: [1000] }),
      point(2, { stocks: [0] }),
      point(3, { stocks: [0], activity: 0.4 }),
    ];
    expect(outlook(forecast({ goods: burning, current }))).toEqual({
      kind: 'runsOut',
      resourceId: 'ingot',
      hour: 2,
      activity: 0.4,
    });
    const tried = [point(0, { stocks: [1000] }), point(3, { stocks: [900] })];
    expect(outlook(forecast({ goods: burning, current, tried }))).toEqual({ kind: 'steady' });
  });

  it('then who cannot pay their bed', () => {
    expect(outlook(forecast({ current: [point(0), point(1, { hardship: 0.3 })] }))).toEqual({
      kind: 'hardship',
      share: 0.3,
    });
  });

  it('reads the point nearest to an hour', () => {
    const at = pointAt([point(0), point(4, { fund: 7 }), point(6)], 4.4);
    expect(at && valueOf(at, { kind: 'fund' })).toBe(7);
    expect(pointAt([], 1)).toBeUndefined();
  });
});
