import type { Past } from '@dyingstar-admin/contracts/universesimulator';
import {
  compareHealth,
  needHealth,
  villageHealth,
  type Network,
  type NetworkVillage,
} from './marks';

export type { Past };
type PastVillage = Past['villages'][number];
type Stock = NetworkVillage['stocks'][number];

/** Days one may go back; the simulator keeps no more than it is set to. */
export const PAST_PERIODS = [1, 3, 7, 14] as const;

/** Where one stands in time: the days looked back at, and the instant; none: the last one. */
export interface Moment {
  days: number;
  frame: number | null;
}

/** The instant looked at, whatever the length of what came back. */
export const frameOf = (past: Past, { frame }: Moment) =>
  Math.min(frame ?? Infinity, past.times.length - 1);

/** A stock with what it held then; what it needs is today's, nothing else being written down. */
const stockThen = (stock: Stock, available: number): Stock => ({
  ...stock,
  available,
  quantity: available,
  held: 0,
  autonomyHours: stock.netFlowPerHour < 0 ? Math.max(0, available) / -stock.netFlowPerHour : null,
});

function villageThen(
  village: NetworkVillage,
  then: PastVillage | undefined,
  frame: number,
): NetworkVillage {
  const held = new Map(then?.stocks.map((s) => [s.resourceId, s.available[frame]]));
  return {
    ...village,
    population: then?.population[frame] ?? 0,
    stocks: village.stocks.flatMap((stock) => {
      const available = held.get(stock.resourceId);
      return available == null ? [] : [stockThen(stock, available)];
    }),
  };
}

const byId = (past: Past) => new Map(past.villages.map((v) => [v.villageId, v]));

/** The network as it was: what was not written down (what was on the road) is left out. */
export function networkAt(network: Network, past: Past, frame: number): Network {
  const then = byId(past);
  return {
    ...network,
    villages: network.villages.map((v) => villageThen(v, then.get(v.id), frame)),
    activeLegs: [],
  };
}

/**
 * At each instant, how many villages were short of something, or of `resource`; null when no stock
 * was written down, the simulation being stopped: that is no good news.
 */
export function shortages(network: Network, past: Past, resource?: string): (number | null)[] {
  const then = byId(past);
  return past.times.map((_, frame) => {
    const villages = network.villages.map((v) => villageThen(v, then.get(v.id), frame));
    if (villages.every((v) => v.stocks.length === 0)) return null;
    return villages.filter((v) => ['empty', 'below'].includes(villageHealth(v, resource))).length;
  });
}

export interface PastPoint {
  hour: number;
  value: number;
}
export type PastCurve = { resourceId: string | null; points: PastPoint[] };

/** What to draw of a village: the stocks it needs, worst first, then its people (no resource). */
export function pastCurves(village: NetworkVillage, past: Past): PastCurve[] {
  const then = past.villages.find((v) => v.villageId === village.id);
  const last = past.times.length - 1;
  const curve = (resourceId: string | null, values: readonly (number | null)[]): PastCurve => ({
    resourceId,
    points: values.flatMap((value, i) =>
      value === null ? [] : [{ hour: ((i - last) * past.stepMinutes) / 60, value }],
    ),
  });
  const needed = village.stocks
    .filter((s) => needHealth(s) !== 'none')
    .sort((a, b) => compareHealth(needHealth(a), needHealth(b)));
  return [
    ...needed.map((s) =>
      curve(s.resourceId, then?.stocks.find((p) => p.resourceId === s.resourceId)?.available ?? []),
    ),
    curve(null, then?.population ?? []),
  ].filter((c) => c.points.length > 0);
}

/** The stock that stood empty the longest, and for how many hours; none if none ever did. */
export function longestDry(curves: readonly PastCurve[], { stepMinutes }: Past) {
  const dry = curves
    .flatMap(({ resourceId, points }) =>
      resourceId === null
        ? []
        : [{ resourceId, hours: (points.filter((p) => p.value <= 0).length * stepMinutes) / 60 }],
    )
    .sort((a, b) => b.hours - a.hours)[0];
  return dry && dry.hours > 0 ? dry : null;
}
