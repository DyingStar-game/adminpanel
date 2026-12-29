import type { V } from '@dyingstar-admin/schemas';
import { groundDistance, type Mark, type Network } from './marks';

/**
 * The simulated life of the map (ADR 0035): dots that show what the simulation says is going on
 * — goods to carry, trade between two villages, people in the streets — not where a given truck
 * is, which no service knows. The map says so next to them.
 */
export type TripKind = 'delivery' | 'mining' | 'trade';

export interface Trip {
  key: string;
  kind: TripKind;
  from: V;
  to: V;
  /** Seconds of a one-way journey on screen. */
  seconds: number;
  /** Where in its journey it starts, 0 to 1. */
  offset: number;
}

const SECONDS_PER_KM = 1.6;
const MIN_SECONDS = 8;
/** Beyond, a mine is not the one a village digs in. */
const MINE_REACH = 60_000;
/** A village digs in several mines: its carts leave from the closest ones, in turn. */
const MINES_PER_VILLAGE = 5;
/** Dots of one route at most, and of the whole map: a drawing, not a census. */
const TRADE_PER_ROUTE = 6;
const PEOPLE_PER_TRADER = 120;
export const MAX_TRIPS = 1500;

/** A number from 0 to 1 that never changes for the same text: a dot keeps its place. */
export function steady(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  // Mixed once more: ids that differ by their last letter must not end up side by side.
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
}

export function buildTrips(
  network: Network,
  marks: readonly Mark[],
  radius: number,
  /** Shows the goods of this one only; trade, which is of everything, is left out. */
  resource?: string,
): Trip[] {
  const at = new Map(marks.map((m) => [m.id, m.at]));
  const people = new Map(network.villages.map((v) => [v.id, v.population]));
  const mines = marks.filter((m) => m.kind === 'mine');
  const minesOf = new Map<string, V[]>();
  const trips: Trip[] = [];
  const add = (key: string, kind: TripKind, from: V, to: V) => {
    const km = groundDistance(from, to, radius) / 1000;
    trips.push({
      key,
      kind,
      from,
      to,
      seconds: Math.max(MIN_SECONDS, km * SECONDS_PER_KM),
      offset: steady(key),
    });
  };

  for (const leg of network.activeLegs) {
    const to = at.get(leg.toVillageId);
    if (!to || (resource && leg.resourceId !== resource)) continue;
    const from = leg.fromVillageId ? at.get(leg.fromVillageId) : mineNear(leg, to);
    if (from) add(leg.legId, leg.fromVillageId ? 'delivery' : 'mining', from, to);
  }
  for (const route of resource ? [] : network.routes) {
    const from = at.get(route.fromVillageId);
    const to = at.get(route.toVillageId);
    if (!route.active || !from || !to) continue;
    const size = Math.sqrt(
      (people.get(route.fromVillageId) ?? 0) * (people.get(route.toVillageId) ?? 0),
    );
    const dots = Math.min(TRADE_PER_ROUTE, Math.ceil(size / PEOPLE_PER_TRADER));
    for (let i = 0; i < dots; i++) add(`${route.id}/${i}`, 'trade', from, to);
  }
  return trips.slice(0, MAX_TRIPS);

  function mineNear({ legId, toVillageId }: Network['activeLegs'][number], village: V) {
    let near = minesOf.get(toVillageId);
    if (!near) {
      near = mines
        .map((mine) => ({ at: mine.at, distance: groundDistance(mine.at, village, radius) }))
        .filter(({ distance }) => distance < MINE_REACH)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, MINES_PER_VILLAGE)
        .map((mine) => mine.at);
      minesOf.set(toVillageId, near);
    }
    return near[Math.floor(steady(legId) * near.length)];
  }
}

/** Where a trip is at `seconds`: there, then back, for ever. */
export function tripAt(trip: Trip, seconds: number): V {
  const turn = (((seconds / trip.seconds + trip.offset * 2) % 2) + 2) % 2;
  const t = turn < 1 ? turn : 2 - turn;
  const mix = (i: 0 | 1 | 2) => trip.from[i] + (trip.to[i] - trip.from[i]) * t;
  const point: V = [mix(0), mix(1), mix(2)];
  const length = Math.hypot(...point) || 1;
  return [point[0] / length, point[1] / length, point[2] / length];
}

/** One passer-by per this many inhabitants, up to a limit: a crowd, not a list of people. */
const PEOPLE_PER_DOT = 4;
const MAX_PASSERS_BY = 200;
export const passersBy = (population: number) =>
  Math.min(MAX_PASSERS_BY, Math.round(population / PEOPLE_PER_DOT));

/**
 * Metres east and north of the village's centre of its `index`th passer-by: from one corner of
 * the streets to another, each at its own pace.
 */
export function strollAt(villageId: string, index: number, reach: number, seconds: number) {
  const seed = steady(`${villageId}/${index}`) * 1000;
  const lap = seconds / (14 + (seed % 9)) + seed;
  const step = Math.floor(lap);
  const t = lap - step;
  const corner = (n: number) => {
    const angle = steady(`${index}:${n}a`) * Math.PI * 2;
    const distance = Math.sqrt(steady(`${index}:${n}d`)) * reach;
    return [Math.cos(angle) * distance, Math.sin(angle) * distance] as const;
  };
  const a = corner(step);
  const b = corner(step + 1);
  return { east: a[0] + (b[0] - a[0]) * t, north: a[1] + (b[1] - a[1]) * t };
}
