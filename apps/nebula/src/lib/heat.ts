import type { V } from '@dyingstar-admin/schemas';
import type { LocalPrice } from '@dyingstar-admin/contracts/universesimulator';
import { legsOf } from './chain';
import { needHealth, type Mark, type Network } from './marks';

/** What the map can be warmed by, over the economy. */
export const HEATS = ['shortage', 'price', 'transport'] as const;
export type HeatId = (typeof HEATS)[number];

export interface Heat {
  id: HeatId;
  /** Weights go from 0 (cold, not drawn) to 1. */
  spots: { at: V; weight: number }[];
  lines: { from: V; to: V; weight: number }[];
  /** By village: how much it lacks (0 to 1), the kilograms to carry, or times the usual price. */
  values: ReadonlyMap<string, number>;
}

/** A village just under its threshold is warm already: it has asked for more. */
const WARM = 0.25;

/** How badly a stock is missing: 1 when there is none left, from the threshold down. */
export function lack(stock: Network['villages'][number]['stocks'][number]): number {
  const health = needHealth(stock);
  if (health === 'empty') return 1;
  if (health !== 'below' || !stock.minThreshold) return 0;
  return WARM + (1 - WARM) * (1 - stock.available / stock.minThreshold);
}

export function buildHeat(
  id: HeatId,
  network: Network,
  marks: readonly Mark[],
  /** Kilograms of one unit: litres, crates and ore are carried by the same trucks. */
  massOf: (resourceId: string) => number,
  resource?: string,
  prices: readonly LocalPrice[] = [],
): Heat {
  const at = new Map(marks.map((m) => [m.id, m.at]));
  if (id === 'price') return dearness(prices, at, resource);
  return id === 'shortage'
    ? shortages(network, at, resource)
    : transports(network, at, massOf, resource);
}

/** Times the usual price at which a place cannot get any warmer: the simulator's own ceiling. */
const DEAREST = 4;

/** Where things cost more than elsewhere: the dearest good of each village, or the one looked at. */
function dearness(
  prices: readonly LocalPrice[],
  at: ReadonlyMap<string, V>,
  resource?: string,
): Heat {
  const values = new Map<string, number>();
  for (const { villageId, resourceId, localFactor } of prices) {
    if (resource && resourceId !== resource) continue;
    values.set(villageId, Math.max(values.get(villageId) ?? 0, localFactor));
  }
  const spots = [...values].flatMap(([id, factor]) => {
    const place = at.get(id);
    // Twice the price is half as warm as four times: people read prices in proportions.
    const weight = Math.min(1, Math.log(factor) / Math.log(DEAREST));
    return place && weight > 0 ? [{ at: place, weight }] : [];
  });
  return { id: 'price', spots, lines: [], values };
}

function shortages(network: Network, at: ReadonlyMap<string, V>, resource?: string): Heat {
  const values = new Map<string, number>();
  const spots: Heat['spots'] = [];
  for (const village of network.villages) {
    const weight = Math.max(
      0,
      ...village.stocks.filter((s) => !resource || s.resourceId === resource).map(lack),
    );
    const place = at.get(village.id);
    if (weight === 0) continue;
    values.set(village.id, weight);
    if (place) spots.push({ at: place, weight });
  }
  return { id: 'shortage', spots, lines: [], values };
}

/** What is ordered and not delivered: along the road between two villages, or around the mines. */
function transports(
  network: Network,
  at: ReadonlyMap<string, V>,
  massOf: (resourceId: string) => number,
  resource?: string,
): Heat {
  const values = new Map<string, number>();
  const roads = new Map<string, { from: string; to: string; mass: number }>();
  const around = new Map<string, number>();
  const add = (to: Map<string, number>, id: string, mass: number) =>
    to.set(id, (to.get(id) ?? 0) + mass);
  for (const leg of legsOf(network, resource)) {
    const mass = leg.quantity * massOf(leg.resourceId);
    const { fromVillageId: from, toVillageId: to } = leg;
    add(values, to, mass);
    if (!from || from === to) {
      add(around, to, mass);
      continue;
    }
    add(values, from, mass);
    // Both ways are the same road.
    const key = from < to ? `${from}/${to}` : `${to}/${from}`;
    const road = roads.get(key) ?? { from, to, mass: 0 };
    road.mass += mass;
    roads.set(key, road);
  }
  // Against the busiest place: a square root keeps the small ones in sight.
  const top = Math.max(1, ...around.values(), ...[...roads.values()].map((r) => r.mass));
  const weight = (mass: number) => Math.sqrt(mass / top);
  return {
    id: 'transport',
    values,
    spots: [...around].flatMap(([id, mass]) => {
      const place = at.get(id);
      return place ? [{ at: place, weight: weight(mass) }] : [];
    }),
    lines: [...roads.values()].flatMap(({ from, to, mass }) => {
      const a = at.get(from);
      const b = at.get(to);
      return a && b ? [{ from: a, to: b, weight: weight(mass) }] : [];
    }),
  };
}
