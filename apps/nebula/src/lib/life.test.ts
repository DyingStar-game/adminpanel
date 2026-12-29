import { describe, expect, it } from 'vitest';
import { directionOf } from '@dyingstar-admin/schemas';
import { mark, network, stock, village } from '~/test/fixtures';
import { buildAttention } from './attention';
import { needHealth, villageHealth, type Mark, type Network } from './marks';
import { networkPaths, pathOf } from './paths';
import { buildTrips, MAX_TRIPS, passersBy, strollAt, tripAt, type Trip } from './traffic';

const A = mark({ id: 'A', at: directionOf(0, 0) });
const B = mark({ id: 'B', at: directionOf(0, 0.1) });
const near = mark({ id: 'm1', kind: 'mine', at: directionOf(0, 0.02) });
const route = { id: 'r', fromVillageId: 'A', toVillageId: 'B', active: true };
const leg = (id: string, from: string | null) => ({
  legId: id,
  fromVillageId: from,
  toVillageId: 'B',
});
const world = (over: object) =>
  network({ villages: [village('A'), village('B')], ...over } as never);

const trips = (net: Network, marks: Mark[], resource?: string) =>
  buildTrips(net, marks, 6e6, networkPaths(net, marks, null, 6e6), resource);

describe('simulated life', () => {
  it('draws a delivery between villages, and ore from a mine nearby', () => {
    const drawn = trips(world({ activeLegs: [leg('1', 'A'), leg('2', null)] }), [A, B, near]);
    expect(drawn.map((t) => [t.kind, t.path.points[0]])).toEqual([
      ['delivery', A.at],
      ['mining', near.at],
    ]);
  });

  it('draws no ore when no mine is near, and no trade on a cut route', () => {
    const far = { ...near, at: directionOf(60, 90) };
    const cut = world({ activeLegs: [leg('2', null)], routes: [{ ...route, active: false }] });
    expect(trips(cut, [A, B, far])).toEqual([]);
  });

  it('sends goods and trade along the road of the game', () => {
    const net = world({ activeLegs: [{ ...leg('back', 'B'), toVillageId: 'A' }], routes: [route] });
    const ways = [{ routeId: 'r', metres: 9, line: [0, 0, 0.05, 0.05, 0, 0.1] }];
    const paths = networkPaths(net, [A, B], ways, 6e6);
    const drawn = buildTrips(net, [A, B], 6e6, paths);
    expect(drawn.length).toBeGreaterThan(1);
    expect(new Set(drawn.map((t) => t.path.points[1]))).toEqual(new Set([directionOf(0.05, 0.05)]));
    expect(tripAt({ ...drawn[0], offset: 0 } as Trip, 0)[2]).toBeCloseTo(B.at[2]);
  });

  it('follows one resource when asked to: its goods, and no other trade', () => {
    const net = world({
      activeLegs: [
        { ...leg('1', 'A'), resourceId: 'ore' },
        { ...leg('2', 'A'), resourceId: 'steel' },
      ],
      routes: [route],
    });
    expect(trips(net, [A, B], 'ore').map((t) => t.key)).toEqual(['1']);
  });

  it('has a limit, whatever the simulation holds', () => {
    const activeLegs = Array.from({ length: MAX_TRIPS * 2 }, (_, i) => leg(String(i), 'A'));
    expect(trips(world({ activeLegs }), [A, B])).toHaveLength(MAX_TRIPS);
  });

  it('goes there, then back', () => {
    const trip = {
      key: 'k',
      kind: 'trade',
      path: pathOf([A.at, B.at], 6e6),
      seconds: 10,
      offset: 0,
    } as const;
    expect(tripAt(trip, 0)).toEqual(A.at);
    tripAt(trip, 10).forEach((n, i) => expect(n).toBeCloseTo(B.at[i] ?? 0));
    tripAt(trip, 20).forEach((n, i) => expect(n).toBeCloseTo(A.at[i] ?? 0));
  });

  it('keeps passers-by in their streets, without jumps', () => {
    expect(passersBy(0)).toBe(0);
    for (let s = 0; s < 100; s += 0.5) {
      const p = strollAt('A', 3, 200, s);
      const q = strollAt('A', 3, 200, s + 0.05);
      expect(Math.hypot(p.east, p.north)).toBeLessThanOrEqual(200);
      expect(Math.hypot(p.east - q.east, p.north - q.north)).toBeLessThan(5);
    }
  });
});

describe('what waits', () => {
  const none = stock({ resourceId: 'gold', available: 0, minThreshold: null });

  it('does not call a shortage an empty shelf nobody asked to fill', () => {
    expect(needHealth(none)).toBe('none');
    expect(needHealth({ ...none, netFlowPerHour: -2 })).toBe('empty');
    expect(needHealth(stock({ available: 0 }))).toBe('empty');
    expect(villageHealth(village('A', [none, stock({ available: 10 })]))).toBe('below');
  });

  it('is one line a trouble, the stopped simulation and reports first', () => {
    const villages = [village('A', [stock({ available: 0 }), none]), village('B', [stock()])];
    const lines = buildAttention({
      reports: 2,
      placeNames: 1,
      network: network({ villages }),
      simulation: { paused: true },
    });
    expect(lines.map((l) => [l.kind, l.count])).toEqual([
      ['simulation', 1],
      ['report', 2],
      ['shortage', 1],
      ['placeName', 1],
    ]);
  });

  it('is empty for an account that may read nothing', () => {
    expect(buildAttention({})).toEqual([]);
  });
});
