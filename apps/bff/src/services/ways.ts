import { LRUCache } from 'lru-cache';
import { latLonOf, type SimulationWay, type V } from '@dyingstar-admin/schemas';
import type { TerrainClient } from '../clients/terrain';
import { roadWays, type Link } from '../lib/roadNetwork';

/** A village and where it is from its body's centre, when known. */
interface Village {
  id: string;
  x?: number | null;
  y?: number | null;
  z?: number | null;
}
/** What is read of `universesimulator`'s network. */
interface Network {
  villages: Village[];
  routes: { id: string; fromVillageId: string; toVillageId: string; active: boolean }[];
}
interface Asked {
  ground: string;
  places: Map<string, V>;
  links: Link[];
  radius: number;
}

/** Between two places roads are looked for along the line, this often (radians: 60 km on a planet). */
const LOOK_EVERY = 0.01;
/** Networks kept: one a body with villages. */
const KEPT = 8;

/** A metre, in degrees, on the largest of the game's bodies. */
const rounded = (degrees: number) => Math.round(degrees * 1e5) / 1e5;

/**
 * Which roads of the game the simulation's routes follow. The simulator links villages without
 * knowing the roads; worked out again only when villages, routes or roads have changed.
 */
export function createWays(terrain: TerrainClient) {
  const worked = new LRUCache<string, SimulationWay[], Asked>({
    max: KEPT,
    fetchMethod: async (_key, _stale, { context }) => {
      const { ground, places, links, radius } = context;
      const around = links.flatMap(({ from, to }) => between(places.get(from), places.get(to)));
      const roads = await terrain.roadsAround(ground, around);
      return roadWays(roads, places, links, radius).map(({ id, metres, line }) => ({
        routeId: id,
        metres: Math.round(metres),
        line: line.flatMap((point) => {
          const { lat, lon } = latLonOf(point);
          return [rounded(lat), rounded(lon)];
        }),
      }));
    },
  });

  return async (
    ground: string,
    { villages, routes }: Network,
    /** Villages the simulation does not run: roads go through them too. */
    others: readonly Village[] = [],
  ): Promise<SimulationWay[] | null> => {
    const version = await terrain.roadsVersion(ground);
    if (!version) return null;
    const places = new Map<string, V>();
    let radius = 0;
    for (const { id, x, y, z } of [...others, ...villages]) {
      if (x == null || y == null || z == null) continue;
      const height = Math.hypot(x, y, z);
      if (height === 0) continue;
      radius = Math.max(radius, height);
      places.set(id, [x / height, y / height, z / height]);
    }
    const links = routes
      .filter((r) => r.active)
      .map((r) => ({ id: r.id, from: r.fromVillageId, to: r.toVillageId }));
    const key = JSON.stringify([ground, version, [...places], links]);
    return (await worked.fetch(key, { context: { ground, places, links, radius } })) ?? [];
  };
}

/** Places on the line from one to the other, both ends included. */
function between(from: V | undefined, to: V | undefined): V[] {
  if (!from || !to) return [];
  const steps = Math.ceil(
    Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) / LOOK_EVERY,
  );
  return Array.from({ length: steps + 1 }, (_, i) => {
    const mix = (k: 0 | 1 | 2) => from[k] + ((to[k] - from[k]) * i) / Math.max(1, steps);
    const point: V = [mix(0), mix(1), mix(2)];
    const length = Math.hypot(...point) || 1;
    return [point[0] / length, point[1] / length, point[2] / length];
  });
}
