import type { MineralSource } from '@dyingstar-admin/contracts/universesimulator';
import { compareHealth, needHealth, type Network, type NetworkVillage } from './marks';

/**
 * A resource from where it is dug to who uses it, and why it is missing where it is: the rules are
 * those of the simulation's planner (`universesimulator`, `simulation/planner.rs`). A village digs
 * its own when it can, else is supplied by the nearest one with a surplus, else the nearest one
 * that digs it is asked for more. What is refined (ingots) is never dug: its input is, and is
 * refined at home by who has a refinery, else on its way from who has some to spare.
 */
export const CAUSES = [
  'offered',
  'held',
  'dry',
  'digs',
  'refines',
  'input',
  'supplier',
  'mine',
  'nobody',
  'cut',
] as const;
export type Cause = (typeof CAUSES)[number];

/** The steps of the chain, in the order goods go through them. */
export const STEPS = ['dug', 'made', 'stored', 'carried', 'used'] as const;
export type Step = (typeof STEPS)[number];

/** The step to look at for each cause. */
const STEP_OF: Record<Cause, Step> = {
  offered: 'carried',
  held: 'carried',
  dry: 'dug',
  digs: 'dug',
  refines: 'made',
  input: 'made',
  supplier: 'carried',
  mine: 'dug',
  nobody: 'stored',
  cut: 'carried',
};

export interface Shortage {
  village: NetworkVillage;
  stock: NetworkVillage['stocks'][number];
  cause: Cause;
  /** What is ordered for it. */
  ordered: number;
  /** Who could supply it, or dig for it. */
  from?: NetworkVillage;
}

export interface Chain {
  /** The mines: of the resource, or of what it is made from. */
  dug: { places: number; dry: number };
  /** For what is refined: who has a refinery, and the input there is to spare. */
  made: { places: number; input: number } | null;
  stored: { available: number; spare: number };
  carried: { offered: number; held: number; legs: number };
  used: { villages: number; short: number; perHour: number };
  /** The worst first. */
  shortages: Shortage[];
  /** The most common cause, and how many villages it explains. */
  jam: { cause: Cause; step: Step; count: number } | null;
}

type Leg = Network['activeLegs'][number];
const isOpen = (leg: Leg) => !['completed', 'failed', 'cancelled'].includes(leg.status);
/** What is ordered and not delivered, of one resource or of all. */
export const legsOf = (network: Network, resourceId?: string) =>
  network.activeLegs.filter((l) => (!resourceId || l.resourceId === resourceId) && isOpen(l));

export function buildChain(
  network: Network,
  sources: readonly MineralSource[],
  resourceId: string,
  /** What it is refined from, if it is. */
  inputId?: string,
): Chain {
  const villages = new Map(network.villages.map((v) => [v.id, v]));
  // What is dug and sent to meet a shortage.
  const carriedId = inputId ?? resourceId;
  const stockOf = (v: NetworkVillage, id = resourceId) => v.stocks.find((s) => s.resourceId === id);
  const own = new Map(
    sources
      .filter((s) => s.resourceId === carriedId && villages.has(s.villageId))
      .map((s) => [s.villageId, s]),
  );
  // It keeps up to its target, but nothing of what it digs: that is there to be sent.
  const spareOf = (v: NetworkVillage) => {
    const stock = stockOf(v, carriedId);
    return stock
      ? Math.max(0, stock.available - (own.has(v.id) ? 0 : (stock.targetLevel ?? 0)))
      : 0;
  };
  const legs = legsOf(network, resourceId);
  const incoming = new Map<string, { offered: number; held: number }>();
  for (const leg of legs) {
    const sum = incoming.get(leg.toVillageId) ?? { offered: 0, held: 0 };
    sum[leg.status === 'published' ? 'offered' : 'held'] += leg.quantity;
    incoming.set(leg.toVillageId, sum);
  }

  const stocked = network.villages.filter((v) => spareOf(v) > 0).map((v) => v.id);
  const digging = [...own].filter(([, s]) => s.remainingUnits !== 0).map(([id]) => id);
  const supplier = nearestTo(network, stocked);
  const digger = nearestTo(network, digging);
  const joined = new Set(
    network.routes.filter((r) => r.active).flatMap((r) => [r.fromVillageId, r.toVillageId]),
  );

  const explain = (village: NetworkVillage): Pick<Shortage, 'cause' | 'from'> => {
    const coming = incoming.get(village.id);
    if (coming) return { cause: coming.offered > 0 ? 'offered' : 'held' };
    if (inputId && village.refines && (stockOf(village, inputId)?.available ?? 0) > 0) {
      return { cause: 'refines' };
    }
    const source = own.get(village.id);
    if (source && !inputId) return { cause: source.remainingUnits === 0 ? 'dry' : 'digs' };
    if (!joined.has(village.id)) return { cause: 'cut' };
    const other = (nearest: Nearest) =>
      villages.get(nearest.get(village.id)?.find((id) => id !== village.id) ?? '');
    const near = other(supplier);
    if (near) return { cause: inputId ? 'input' : 'supplier', from: near };
    const mine = other(digger);
    return mine ? { cause: 'mine', from: mine } : { cause: 'nobody' };
  };

  const asking = network.villages.flatMap((village) => {
    const stock = stockOf(village);
    return stock && (stock.minThreshold != null || stock.netFlowPerHour < 0)
      ? [{ village, stock, health: needHealth(stock) }]
      : [];
  });
  const shortages = asking
    .filter(({ health }) => health === 'empty' || health === 'below')
    .sort(
      (a, b) =>
        compareHealth(a.health, b.health) ||
        (a.stock.autonomyHours ?? Infinity) - (b.stock.autonomyHours ?? Infinity) ||
        a.village.name.localeCompare(b.village.name, undefined, { numeric: true }),
    )
    .map(({ village, stock }): Shortage => {
      const { offered = 0, held = 0 } = incoming.get(village.id) ?? {};
      return { village, stock, ordered: offered + held, ...explain(village) };
    });

  const sum = <T>(items: Iterable<T>, of: (item: T) => number) =>
    [...items].reduce((total, item) => total + of(item), 0);
  return {
    dug: { places: own.size, dry: own.size - digging.length },
    made: inputId
      ? {
          places: network.villages.filter((v) => v.refines).length,
          input: sum(network.villages, spareOf),
        }
      : null,
    stored: {
      available: sum(network.villages, (v) => stockOf(v)?.available ?? 0),
      spare: sum(network.villages, (v) => (inputId ? surplus(stockOf(v)) : spareOf(v))),
    },
    carried: {
      offered: sum(incoming.values(), (i) => i.offered),
      held: sum(incoming.values(), (i) => i.held),
      legs: legs.length,
    },
    used: {
      villages: asking.length,
      short: shortages.length,
      perHour: sum(asking, ({ stock }) => Math.max(0, -stock.netFlowPerHour)),
    },
    shortages,
    jam: jamOf(shortages),
  };
}

const surplus = (stock: Shortage['stock'] | undefined) =>
  Math.max(0, (stock?.available ?? 0) - (stock?.targetLevel ?? 0));

function jamOf(shortages: readonly Shortage[]): Chain['jam'] {
  const counts = new Map<Cause, number>();
  for (const { cause } of shortages) counts.set(cause, (counts.get(cause) ?? 0) + 1);
  const [first] = [...counts].sort((a, b) => b[1] - a[1]);
  return first ? { cause: first[0], step: STEP_OF[first[0]], count: first[1] } : null;
}

/** For each village, the two nearest places: the first may be itself, which cannot help itself. */
type Nearest = ReadonlyMap<string, string[]>;

/** The nearest of `starts` a road leads from, in one pass over the whole network. */
function nearestTo(network: Network, starts: readonly string[]): Nearest {
  const roads = new Map<string, { to: string; cost: number }[]>();
  const add = (from: string, to: string, cost: number) => {
    const known = roads.get(from);
    if (known) known.push({ to, cost });
    else roads.set(from, [{ to, cost }]);
  };
  for (const r of network.routes) {
    if (!r.active) continue;
    add(r.fromVillageId, r.toVillageId, r.cost);
    if (r.bidirectional) add(r.toVillageId, r.fromVillageId, r.cost);
  }
  const best = new Map(starts.map((id) => [id, [{ origin: id, cost: 0 }]]));
  let front = [...starts];
  // Relaxed ring after ring: a few rounds on a network of roads, whatever its size.
  while (front.length > 0) {
    const next = new Set<string>();
    for (const id of front) {
      for (const { to, cost } of roads.get(id) ?? []) {
        for (const here of best.get(id) ?? []) {
          const known = best.get(to) ?? [];
          const total = here.cost + cost;
          const same = known.find((k) => k.origin === here.origin);
          if (total >= (same ? same.cost : (known[1]?.cost ?? Infinity))) continue;
          best.set(
            to,
            [...known.filter((k) => k !== same), { origin: here.origin, cost: total }]
              .sort((a, b) => a.cost - b.cost)
              .slice(0, 2),
          );
          next.add(to);
        }
      }
    }
    front = [...next];
  }
  return new Map([...best].map(([id, near]) => [id, near.map((k) => k.origin)]));
}

export interface FlowNode {
  id: string;
  /** Null for the ground, and for the others put together. */
  villageId: string | null;
  value: number;
  /** How many places it stands for. */
  places: number;
}
export type FlowState = 'offered' | 'held';
export interface Flow {
  from: FlowNode[];
  states: { id: FlowState; value: number }[];
  to: FlowNode[];
  left: { from: string; state: FlowState; value: number }[];
  right: { state: FlowState; to: string; value: number }[];
  total: number;
}
export const GROUND = 'ground';
export const OTHERS = 'others';

/** What is ordered, by where it leaves from, what it waits for, and who it is for. */
export function buildFlow(network: Network, resourceId: string, rows = 6): Flow {
  const legs = legsOf(network, resourceId).map((leg) => ({
    from: leg.fromVillageId ?? GROUND,
    to: leg.toVillageId,
    state: (leg.status === 'published' ? 'offered' : 'held') as FlowState,
    value: leg.quantity,
  }));
  const from = largest(legs, (l) => l.from, rows);
  const to = largest(legs, (l) => l.to, rows);
  const left = new Map<string, Flow['left'][number]>();
  const right = new Map<string, Flow['right'][number]>();
  const states = new Map<FlowState, number>();
  for (const { state, value, ...leg } of legs) {
    const a = from.nodeOf(leg.from);
    const b = to.nodeOf(leg.to);
    states.set(state, (states.get(state) ?? 0) + value);
    const l = left.get(`${a}/${state}`) ?? { from: a, state, value: 0 };
    l.value += value;
    left.set(`${a}/${state}`, l);
    const r = right.get(`${state}/${b}`) ?? { state, to: b, value: 0 };
    r.value += value;
    right.set(`${state}/${b}`, r);
  }
  return {
    from: from.nodes,
    to: to.nodes,
    states: (['offered', 'held'] as const).flatMap((id) => {
      const value = states.get(id);
      return value ? [{ id, value }] : [];
    }),
    left: [...left.values()],
    right: [...right.values()],
    total: legs.reduce((sum, l) => sum + l.value, 0),
  };
}

/** The largest few by name, the rest as one: a hundred villages still make a readable drawing. */
function largest<T extends { value: number }>(items: T[], idOf: (item: T) => string, rows: number) {
  const totals = new Map<string, number>();
  for (const item of items) totals.set(idOf(item), (totals.get(idOf(item)) ?? 0) + item.value);
  const sorted = [...totals].sort((a, b) => b[1] - a[1]);
  const named = sorted.length > rows ? sorted.slice(0, rows - 1) : sorted;
  const rest = sorted.slice(named.length);
  const known = new Set(named.map(([id]) => id));
  const nodes: FlowNode[] = named.map(([id, value]) => ({
    id,
    villageId: id === GROUND ? null : id,
    value,
    places: 1,
  }));
  if (rest.length > 0) {
    nodes.push({
      id: OTHERS,
      villageId: null,
      value: rest.reduce((sum, [, value]) => sum + value, 0),
      places: rest.length,
    });
  }
  return { nodes, nodeOf: (id: string) => (known.has(id) ? id : OTHERS) };
}
