import type { z } from 'zod';
import {
  directionOf,
  type BodyMapResponse,
  type SimulationNetworkExtras,
  type V,
} from '@dyingstar-admin/schemas';
import type { zRefiningNetwork } from '@dyingstar-admin/contracts/universesimulator';
import { stockHealth, type StockHealth } from '@/lib/simulation';

export type Network = z.infer<typeof zRefiningNetwork> & SimulationNetworkExtras;
export type NetworkVillage = Network['villages'][number];

/** Families of things drawn on a body, each with its own sign. */
export const MARK_KINDS = [
  'village',
  'npc',
  'player',
  'vehicle',
  'depot',
  'mine',
  'herd',
  'storm',
  'lava',
  'discovery',
  'station',
  'rock',
  'object',
] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

const MOVING: readonly MarkKind[] = ['npc', 'player', 'vehicle', 'herd', 'storm'];
export const isPlace = ({ kind }: Mark) => !MOVING.includes(kind);

export interface Mark {
  id: string;
  kind: MarkKind;
  objectType: string;
  name: string | null;
  at: V;
  /** A village's worst stock, when it is simulated. */
  health?: StockHealth;
  /** In game now: an NPC its client plays, a player online (not said when not known). */
  live?: boolean;
  /** An NPC on the move. */
  walking?: boolean;
  /** Placed by the building it is in: not seen from outside. */
  inside?: boolean;
  /** One that may break down: told apart, and seen in its building. */
  machine?: { broken: boolean };
  /** Metres above the floor of that building. */
  up?: number;
  /** Metres above the body's reference radius of whoever may go underground, wherever they are. */
  height?: number;
  /** Metres above the body's reference radius, for what stands on the ground. */
  altitude?: number;
}

const KIND_OF_TYPE: Record<string, MarkKind> = {
  poi_village: 'village',
  vehicle: 'vehicle',
  spaceship: 'vehicle',
  cargo_depot: 'depot',
  mining_depot: 'depot',
  mine: 'mine',
  miningzone: 'mine',
  fauna_group: 'herd',
  dust_devil: 'storm',
  dust_wall: 'storm',
  lava_flow: 'lava',
  discovery: 'discovery',
  station: 'station',
  miningrock: 'rock',
};

/** The sky, saved as objects over the ground: the weather draws it. */
const IN_THE_SKY = ['weather_system', 'weather_field'];

/** The worse first: what a list or a map shows before anything else. */
const WORST_FIRST: readonly StockHealth[] = ['empty', 'below', 'full', 'ok', 'none'];
export const compareHealth = (a: StockHealth, b: StockHealth) =>
  WORST_FIRST.indexOf(a) - WORST_FIRST.indexOf(b);

/**
 * How a village stands for a stock. An empty shelf of what it neither keeps (no threshold) nor
 * uses is no shortage: calling it one would hide the real ones.
 */
export function needHealth(stock: NetworkVillage['stocks'][number]): StockHealth {
  const wanted = stock.minThreshold != null || stock.netFlowPerHour < 0;
  return wanted || stock.available > 0 ? stockHealth(stock) : 'none';
}

/** A village is as well as its worst stock; `resource` looks at that one only. */
export function villageHealth(village: NetworkVillage, resource?: string): StockHealth {
  return village.stocks
    .filter((stock) => !resource || stock.resourceId === resource)
    .map(needHealth)
    .reduce<StockHealth>((worst, h) => (compareHealth(h, worst) < 0 ? h : worst), 'none');
}

/** What each NPC client says its NPC is doing (`GET /api/npc/remote-npcs`). */
export type NpcStates = ReadonlyMap<string, string | null>;
/** What the players in game are doing; the others are offline. */
export type PlayerStates = ReadonlyMap<string, 'online' | 'mission'>;
/** States in which an NPC goes from one place to another. */
const ON_THE_MOVE = /walk|going|driv|travel|deliver|patrol/;

export function buildMarks(
  map: BodyMapResponse | undefined,
  network: Network | undefined,
  npcs: NpcStates | undefined,
  resource?: string,
  online?: PlayerStates,
): Mark[] {
  const simulated = new Map(network?.villages.map((v) => [v.id, v]));
  const inOrbit = new Set(map?.inOrbit);
  const things = [...(map?.points ?? []), ...inOrbit].filter(
    (point) => !IN_THE_SKY.includes(point.object_type),
  );
  return things.map((point) => {
    const village = simulated.get(point.object_uuid);
    const isNpc = point.npc === true || !!npcs?.has(point.object_uuid);
    const kind =
      point.object_type === 'player'
        ? isNpc
          ? 'npc'
          : 'player'
        : (KIND_OF_TYPE[point.object_type] ?? 'object');
    return {
      id: point.object_uuid,
      kind,
      objectType: point.object_type,
      name: village?.name ?? point.name,
      at: directionOf(point.lat, point.lon),
      ...(point.via
        ? { inside: true, up: point.up ?? 0 }
        : inOrbit.has(point)
          ? {}
          : { altitude: point.altitude }),
      ...(kind === 'npc' || kind === 'player' || point.object_type === 'mine'
        ? { height: point.altitude }
        : {}),
      ...(village ? { health: villageHealth(village, resource) } : {}),
      ...(kind === 'npc'
        ? {
            ...(npcs ? { live: npcs.has(point.object_uuid) } : {}),
            walking: ON_THE_MOVE.test(npcs?.get(point.object_uuid) ?? ''),
          }
        : {}),
      ...(kind === 'player' && online ? { live: online.has(point.object_uuid) } : {}),
    } satisfies Mark;
  });
}

/** Metres between two places of a body, along the ground. */
export const groundDistance = (a: V, b: V, radius: number) =>
  2 * radius * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));

export function nearest(marks: readonly Mark[], at: V, radius: number) {
  let best: { mark: Mark; distance: number } | null = null;
  for (const mark of marks) {
    const distance = groundDistance(mark.at, at, radius);
    if (!best || distance < best.distance) best = { mark, distance };
  }
  return best;
}
