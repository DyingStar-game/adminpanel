import { describe, expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import type { Events } from '@dyingstar-admin/contracts/universesimulator';
import { body, BREAKDOWN, CONVOY, eventKind, happening, mark } from '~/test/fixtures';
import {
  announce,
  chosen,
  type Ground,
  happenings,
  nextOpening,
  openings,
  spread,
  tally,
  underWay,
  villageHour,
  wantedAt,
} from './events';
import { clockOf } from './sky';

const NOW = 1_798_585_000;
const HOUR = 3600;
const clock = clockOf(body(), new Map());
const a = mark({ id: 'a', name: 'M0001', at: directionOf(10, 0) });
const b = mark({ id: 'b', name: 'M0002', at: directionOf(10, -1) });
const name = { en: 'Festival', fr: 'Fête' };
const event = (over: Partial<Events['events'][number]> = {}): Events['events'][number] => ({
  id: 'x',
  kind: 'festival',
  villageId: 'a',
  from: NOW,
  to: null,
  villageHour: null,
  subject: null,
  planned: null,
  run: null,
  ...over,
});
const told = (events: Events['events'], family = 'people'): Events => ({
  kinds: [{ id: 'festival', family, name, foreseen: true, plan: null }],
  events,
});
const all = (events?: Events, walls: Parameters<typeof happenings>[1] = []) =>
  happenings(events, walls, [a, b], clock, 6e6, NOW);

describe('happenings', () => {
  it('takes any kind the simulator tells, the first first, over the villages of the body', () => {
    const { events, kinds } = all(
      told([
        event({ villageId: 'b', from: NOW + HOUR, to: NOW + 2 * HOUR }),
        event({ from: NOW - HOUR, subject: name }),
        event({ from: NOW - 9 * HOUR, to: NOW - HOUR }),
        event({ villageId: 'elsewhere' }),
        event({ kind: 'untold' }),
      ]),
    );
    expect(events.map((e) => [e.kind.name.fr, e.village, (e.from - NOW) / HOUR])).toEqual([
      ['Fête', 'M0001', -1],
      ['Fête', 'M0002', 1],
    ]);
    expect(kinds.map((k) => k.id)).toEqual(['dust_wall', 'festival']);
  });

  it('puts a family it has never met with the others', () => {
    expect(all(told([event()], 'space')).events[0]?.kind.family).toBe('other');
  });

  it("follows the village's own day for what happens at one of its hours", () => {
    for (const hours of [0, 5, 13, 21]) {
      const at = NOW + hours * HOUR;
      const comes = villageHour(10, at, a.at, clock);
      expect(clock.hourAt(a.at, comes)).toBeCloseTo(10, 0);
      expect(Math.abs(comes - at)).toBeLessThan(clock.day);
    }
    const later = NOW + 3 * clock.day;
    const hour = { at: 10, lasts: 2 };
    const [festival] = all(told([event({ from: later, to: later, villageHour: hour })])).events;
    const from = villageHour(10, later, a.at, clock);
    expect(festival).toMatchObject({ from, to: from + clock.day / 12 });
    const gone = event({ from: NOW - 3 * clock.day, villageHour: hour });
    expect(all(told([gone])).events).toEqual([]);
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
    const { events } = all(undefined, [wall]);
    expect(events.map((e) => [e.kind.family, e.villageId])).toEqual([['nature', 'a']]);
    expect(events[0]?.from).toBeGreaterThan(NOW);
  });
});

it('keeps a family, begun before a moment', () => {
  const events = [happening({ from: 1 }), happening({ from: 5 }), happening({ kind: CONVOY })];
  expect(chosen(events, null, 3)).toHaveLength(2);
  expect(chosen(events, 'security', 9)).toHaveLength(2);
});

it('puts what is soon over before what waits for someone', () => {
  const events = [
    happening({ id: 'waits', from: 1 }),
    happening({ id: 'long', from: 2, to: 90 }),
    happening({ id: 'short', from: 3, to: 20 }),
    happening({ id: 'later', from: 50, to: 60 }),
  ];
  expect(underWay(events, 10).map((e) => e.id)).toEqual(['short', 'long', 'waits']);
});

it('counts the kinds met, the most frequent first', () => {
  const events = [
    happening({ kind: CONVOY }),
    happening({ kind: BREAKDOWN }),
    happening({ kind: BREAKDOWN }),
  ];
  expect(tally(events).map((t) => [t.kind.id, t.count])).toEqual([
    ['Breakdown', 2],
    ['Convoy', 1],
  ]);
});

it('counts what is under way at each step', () => {
  const events = [happening({ from: -5, to: 15 }), happening({ from: 12, to: 18 })];
  expect(spread(events, 0, 40, 4)).toEqual([1, 2, 0, 0]);
  expect(spread([happening({ from: -5 })], 0, 40, 4)).toEqual([1, 1, 1, 1]);
});

it('stays quick with fifty kinds over five thousand villages', () => {
  const kinds = Array.from({ length: 50 }, (_, i) => ({
    id: `k${i}`,
    family: ['security', 'people', 'technical', 'space'][i % 4] ?? '',
    name,
    foreseen: true,
    plan: null,
  }));
  const marks = Array.from({ length: 5000 }, (_, i) =>
    mark({ id: `v${i}`, at: directionOf(i / 100, 0) }),
  );
  const events = Array.from({ length: 50_000 }, (_, i) =>
    event({
      id: `${i}`,
      kind: `k${i % 50}`,
      villageId: `v${i % 5000}`,
      from: NOW + (i % 300) * HOUR,
      to: NOW + 400 * HOUR,
    }),
  );
  const start = performance.now();
  const made = happenings({ kinds, events }, [], marks, clock, 6e6, NOW).events;
  const of = announce(chosen(made, null, NOW + 24 * HOUR), NOW);
  spread(made, NOW, NOW + 300 * HOUR, 28);
  tally(underWay(made, NOW));
  // A few tens of milliseconds, once a minute; far more would be a loop within a loop.
  expect(performance.now() - start).toBeLessThan(1000);
  expect(made).toHaveLength(50_000);
  expect(of.size).toBeGreaterThan(0);
});

describe('openings', () => {
  const plan = (over = {}) => ({
    allowed: true,
    ahead: 2 * HOUR,
    apart: 24 * HOUR,
    farthest: 720 * HOUR,
    villageHour: null,
    stoppable: false,
    effect: name,
    ...over,
  });
  const until = NOW + 14 * 24 * HOUR;
  const ground = (events: Ground['events'] = []): Ground => ({
    place: a.at,
    clock,
    events,
    now: NOW,
    until,
  });
  const hours = (of: ReturnType<typeof eventKind>, others: Ground['events'] = []) =>
    openings(of, ground(others)).map((at) => (at - NOW) / HOUR);

  it('starts when the game can be told, and stays apart from the others of its kind', () => {
    const visit = eventKind('visit', { plan: plan() });
    expect(hours(visit)).toEqual([2, 8, 14, 26, 50, 74]);
    const others = [
      happening({ kind: visit, from: NOW + 30 * HOUR, to: NOW + 40 * HOUR }),
      happening({ kind: CONVOY, from: NOW + 74 * HOUR, to: NOW + 80 * HOUR }),
    ];
    expect(hours(visit, others)).toEqual([2, 74, 170]);
  });

  it('leaves no room beside one that waits for someone, nor to a kind nobody plans', () => {
    const breakdown = eventKind('breakdown', { plan: plan({ ahead: 0, apart: 0 }) });
    expect(hours(breakdown)[0]).toBe(0);
    expect(hours(breakdown, [happening({ kind: breakdown, from: NOW - HOUR })])).toEqual([]);
    expect(hours(CONVOY)).toEqual([]);
  });

  it('finds the first moment with room from a wanted one on', () => {
    const visit = eventKind('visit', { plan: plan() });
    const others = [
      happening({ kind: visit, from: NOW + 60 * HOUR, to: NOW + 61 * HOUR }),
      happening({ kind: visit, from: NOW + 30 * HOUR, to: NOW + 40 * HOUR }),
    ];
    const next = (wanted: number, of = visit) => {
      const at = nextOpening(of, ground(others), NOW + wanted * HOUR);
      return at === null ? null : (at - NOW) / HOUR;
    };
    expect(next(0)).toBe(2);
    expect(next(5)).toBe(5);
    // Too close to both, the one after the other.
    expect(next(20)).toBe(85);
    expect(next(400)).toBeNull();
    expect(next(0, CONVOY)).toBeNull();
    const convoy = eventKind('convoy', { plan: plan({ villageHour: 10 }) });
    expect(clock.hourAt(a.at, NOW + (next(50, convoy) ?? 0) * HOUR)).toBeCloseTo(10, 0);
  });

  it("comes at its hour of the village's day", () => {
    const convoy = eventKind('convoy', { plan: plan({ ahead: 48 * HOUR, villageHour: 10 }) });
    const moments = openings(convoy, ground());
    expect(moments.length).toBeGreaterThan(1);
    for (const at of moments) {
      expect(at).toBeGreaterThanOrEqual(NOW + 48 * HOUR);
      expect(clock.hourAt(a.at, at)).toBeCloseTo(10, 0);
      // Told back by the simulator, it is the same moment, to the minute.
      expect(Math.abs(villageHour(10, at, a.at, clock) - at)).toBeLessThan(60);
    }
  });
});

it('asks for a whole second, as the simulator wants it', () => {
  const kind = eventKind('dust_wall');
  expect(wantedAt(kind, 1_000_000.25, 0)).toEqual({ kind: 'dust_wall', from: 1_000_001 });
});
