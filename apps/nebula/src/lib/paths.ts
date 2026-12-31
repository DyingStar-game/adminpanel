import type { Road } from '@dyingstar-admin/contracts/universesimulator';
import { directionOf, type V } from '@dyingstar-admin/schemas';
import { groundDistance, type Mark, type Network } from './marks';

/** A line over the ground, one walks along it from 0 to 1. */
export interface Path {
  points: readonly V[];
  /** How far along each point is, 0 to 1. */
  reached: readonly number[];
  metres: number;
}
/** What joins two villages: a road of the game, none, or null when its roads are not known. */
export interface Joined extends Path {
  road: boolean | null;
}
/** By `joint`, both ways round. */
export type Paths = ReadonlyMap<string, Joined>;

export const joint = (from: string, to: string) => `${from}>${to}`;

export function pathOf(points: readonly V[], radius: number): Path {
  let metres = 0;
  const along = points.map(
    (point, i) => (metres += groundDistance(points[i - 1] ?? point, point, radius)),
  );
  return { points, metres, reached: along.map((m) => (metres ? m / metres : 0)) };
}

/** Where one is at `t` of a path. */
export function pointAlong({ points, reached }: Path, t: number): V {
  let [low, high] = [0, points.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((reached[middle] ?? 0) <= t) low = middle;
    else high = middle;
  }
  const a = points[low] ?? [0, 1, 0];
  const b = points[high] ?? a;
  const start = reached[low] ?? 0;
  const part = Math.min(1, Math.max(0, (t - start) / ((reached[high] ?? 1) - start || 1)));
  const mix = (i: 0 | 1 | 2) => a[i] + (b[i] - a[i]) * part;
  const point: V = [mix(0), mix(1), mix(2)];
  const length = Math.hypot(...point) || 1;
  return [point[0] / length, point[1] / length, point[2] / length];
}

/** The active routes as they are drawn: along the game's road, or straight without one. */
export function networkPaths(
  network: Network | undefined,
  marks: readonly Mark[],
  /** Null when the game's roads are not known. */
  ways: readonly Road[] | null,
  radius: number,
): Paths {
  const at = new Map(marks.map((m) => [m.id, m.at]));
  const roads = new Map(ways?.map((way) => [way.routeId, way.line]));
  const paths = new Map<string, Joined>();
  for (const { id, fromVillageId, toVillageId, active } of network?.routes ?? []) {
    const from = at.get(fromVillageId);
    const to = at.get(toVillageId);
    if (!active || !from || !to) continue;
    const line = roads.get(id);
    const points = line ? placesOf(line) : [from, to];
    const road = ways && !!line;
    paths.set(joint(fromVillageId, toVillageId), { ...pathOf(points, radius), road });
    paths.set(joint(toVillageId, fromVillageId), {
      ...pathOf([...points].reverse(), radius),
      road,
    });
  }
  return paths;
}

const placesOf = (line: readonly number[]): V[] =>
  Array.from({ length: line.length / 2 }, (_, i) =>
    directionOf(line[2 * i] ?? 0, line[2 * i + 1] ?? 0),
  );
