import { describe, expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { body, happening, mark } from '~/test/fixtures';
import { chosen, convoyPasses, happenings, spread } from './events';
import { clockOf } from './sky';

const NOW = 1_798_585_000;
const HOUR = 3600;
const clock = clockOf(body(), new Map());
const a = mark({ id: 'a', name: 'M0001', at: directionOf(10, 0) });
const b = mark({ id: 'b', name: 'M0002', at: directionOf(10, -1) });
const none = { inspections: [], convoys: [], breakdowns: [] };
const all = (
  events: Parameters<typeof happenings>[0],
  walls: Parameters<typeof happenings>[1] = [],
) => happenings(events, walls, [a, b], clock, 6e6, NOW);

describe('happenings', () => {
  it('tells what is under way and to come, the first first, over the villages of the body', () => {
    const events = all({
      inspections: [
        { villageId: 'b', from: NOW + HOUR, to: NOW + 2 * HOUR },
        { villageId: 'a', from: NOW - HOUR, to: NOW + HOUR },
        { villageId: 'a', from: NOW - 9 * HOUR, to: NOW - HOUR },
        { villageId: 'elsewhere', from: NOW, to: NOW + HOUR },
      ],
      convoys: [],
      breakdowns: [
        {
          id: 'k',
          villageId: 'a',
          machineId: 'm',
          missionId: null,
          machine: { en: 'lift', fr: 'ascenseur' },
          since: NOW - 50 * HOUR,
        },
      ],
    });
    expect(events.map((e) => [e.kind, e.village, (e.from - NOW) / HOUR])).toEqual([
      ['breakdown', 'M0001', -50],
      ['inspection', 'M0001', -1],
      ['inspection', 'M0002', 1],
    ]);
  });

  it("has a convoy pass at ten o'clock of the village's day its moment is in", () => {
    for (const hours of [0, 5, 13, 21]) {
      const at = NOW + hours * HOUR;
      const passes = convoyPasses(at, a.at, clock);
      expect(clock.hourAt(a.at, passes)).toBeCloseTo(10, 0);
      expect(Math.abs(passes - at)).toBeLessThan(clock.day);
    }
    const later = NOW + 3 * clock.day;
    const [convoy] = all({ ...none, convoys: [{ villageId: 'a', at: later }] });
    expect(convoy).toMatchObject({ kind: 'convoy', from: convoyPasses(later, a.at, clock) });
    expect(all({ ...none, convoys: [{ villageId: 'a', at: NOW - 3 * clock.day }] })).toEqual([]);
  });

  it('tells a wall of dust only to the villages it reaches before it falls', () => {
    const wall = {
      id: 'w',
      lat: 10,
      lon: 1,
      origin: directionOf(10, 1),
      east: 1,
      north: 0,
      speed: 20,
      length: 20_000,
      height: 900,
      bornAt: NOW,
      diesAt: NOW + 1.6 * HOUR,
    };
    const events = all(undefined, [wall]);
    expect(events.map((e) => [e.kind, e.villageId])).toEqual([['wall', 'a']]);
    expect(events[0]?.from).toBeGreaterThan(NOW);
  });
});

it('keeps a kind, begun before a moment', () => {
  const events = [happening({ from: 1 }), happening({ from: 5 }), happening({ kind: 'convoy' })];
  expect(chosen(events, null, 3)).toHaveLength(2);
  expect(chosen(events, 'inspection', 9)).toHaveLength(2);
});

it('counts the villages concerned at each step', () => {
  const events = [
    happening({ from: -5, to: 15 }),
    happening({ from: 12, to: 18 }),
    happening({ kind: 'convoy' }),
  ];
  expect(spread(events, 'inspection', 0, 40, 4)).toEqual([1, 2, 0, 0]);
  expect(spread([happening({ from: -5 })], 'inspection', 0, 40, 4)).toEqual([1, 1, 1, 1]);
});
