import layouts from './layouts.json';
import { Ways } from './ways';

/** A place of a village the crowd goes to, in metres in the village's own frame (x, z). */
export interface Place {
  kind: string;
  /** The game's scene of the building (`canteen`). */
  scene: string;
  at: number[];
  /** Of a home: inside a room, then in front of its door (x, z, x, z). */
  rooms?: number[][];
  /** Its ground: least x and z, most x and z. */
  bounds?: number[];
}
interface Plan {
  places: Place[];
  /** x, z by turns. */
  nodes: number[];
  /** Pairs of nodes. */
  edges: number[];
  /** What stands in the way near the streets, by row: z, then first and last x by turns. */
  solid: number[][];
  doors: number[];
  walls: number[][];
}
export interface Point {
  x: number;
  z: number;
}
export interface Way {
  /** x, z by turns. */
  points: number[];
  /** Metres from its start to each of its points. */
  ends: number[];
}
interface Tree {
  /** The node before each, from the root; -1 for none. */
  before: Int32Array;
  metres: Float64Array;
}

/** As the game cuts what stands in the way (`CrowdFloors.CELL_M`). */
const CELL = 0.25;

/**
 * The places and streets of a village, as the game reads them from its layout (`crowd_routes.gd`,
 * `crowd_floors.gd`). The shortest ways break their ties as the game does.
 */
export class Streets {
  readonly places: readonly Place[];
  readonly count: number;
  private readonly nodes: number[];
  private readonly next: number[][];
  private readonly solid = new Set<string>();
  private readonly trees = new Map<number, Tree>();
  private readonly nearest = new Map<string, number>();

  constructor({ places, nodes, edges, solid }: Plan) {
    this.places = places;
    this.nodes = nodes;
    this.count = nodes.length / 2;
    this.next = Array.from({ length: this.count }, () => []);
    for (let i = 0; i + 1 < edges.length; i += 2) {
      const [a = 0, b = 0] = [edges[i], edges[i + 1]];
      this.next[a]?.push(b);
      this.next[b]?.push(a);
    }
    for (const [z = 0, ...runs] of solid)
      for (let i = 0; i + 1 < runs.length; i += 2)
        for (let x = runs[i] ?? 0; x <= (runs[i + 1] ?? 0); x++) this.solid.add(`${x},${z}`);
  }

  node(i: number): Point {
    return { x: this.nodes[2 * i] ?? 0, z: this.nodes[2 * i + 1] ?? 0 };
  }

  nodeNear({ x, z }: Point): number {
    const key = `${x},${z}`;
    let best = this.nearest.get(key);
    if (best !== undefined) return best;
    best = 0;
    let least = Infinity;
    for (let i = 0; i < this.count; i++) {
      const [dx, dz] = [(this.nodes[2 * i] ?? 0) - x, (this.nodes[2 * i + 1] ?? 0) - z];
      if (dx * dx + dz * dz < least) [least, best] = [dx * dx + dz * dz, i];
    }
    this.nearest.set(key, best);
    return best;
  }

  /** The street one enters a place from. */
  anchor({ at: [x = 0, z = 0] }: Place): Point {
    return this.node(this.nodeNear({ x, z }));
  }

  /** Metres from one point to another along the streets. */
  length(a: Point, b: Point): number {
    const [i, j] = [this.nodeNear(a), this.nodeNear(b)];
    const metres = this.tree(i).metres[j] ?? Infinity;
    if (!Number.isFinite(metres)) return apart(a, b);
    return apart(a, this.node(i)) + metres + apart(this.node(j), b);
  }

  way(a: Point, b: Point): Way {
    const [i, j] = [this.nodeNear(a), this.nodeNear(b)];
    const { before, metres } = this.tree(i);
    const passed: number[] = [];
    if (Number.isFinite(metres[j]))
      for (let at = j; at !== -1; at = before[at] ?? -1) passed.push(at);
    const all = [a, ...passed.reverse().map((n) => this.node(n)), b];
    const ends = [0];
    all.forEach((to, k) => {
      const from = all[k - 1];
      if (from) ends.push((ends[k - 1] ?? 0) + apart(from, to));
    });
    return { points: all.flatMap(({ x, z }) => [x, z]), ends };
  }

  isFree({ x, z }: Point, radius: number): boolean {
    const r = Math.ceil(radius / CELL);
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        if (i * i + j * j <= r * r && this.solid.has(`${cx + i},${cz + j}`)) return false;
    return true;
  }

  /** Whether one can walk straight from one point to the other. */
  isOpen(a: Point, b: Point): boolean {
    const steps = Math.ceil(apart(a, b) / CELL);
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(steps, 1);
      if (!this.isFree({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, CELL)) return false;
    }
    return true;
  }

  /** The shortest ways from a node to all others: the nearest open one first, then the lowest. */
  private tree(root: number): Tree {
    const known = this.trees.get(root);
    if (known) return known;
    const metres = new Float64Array(this.count).fill(Infinity);
    const before = new Int32Array(this.count).fill(-1);
    const done = new Uint8Array(this.count);
    metres[root] = 0;
    const open = [root];
    while (open.length > 0) {
      let pick = 0;
      open.forEach((node, k) => {
        const [a = 0, b = 0] = [metres[node], metres[open[pick] ?? 0]];
        if (a < b || (a === b && node < (open[pick] ?? 0))) pick = k;
      });
      const [at = 0] = open.splice(pick, 1);
      done[at] = 1;
      for (const to of this.next[at] ?? []) {
        const far = (metres[at] ?? 0) + apart(this.node(at), this.node(to));
        if (done[to] || far >= (metres[to] ?? 0)) continue;
        if (metres[to] === Infinity) open.push(to);
        metres[to] = far;
        before[to] = at;
      }
    }
    const tree = { before, metres };
    this.trees.set(root, tree);
    return tree;
  }
}

export const apart = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

const PLANS: Record<string, Plan | undefined> = layouts;
const known = new Map<string, Streets>();
/** The streets of a layout of the game, read once; nothing for one Nebula does not know yet. */
export function streetsOf(layout: string): Streets | undefined {
  const plan = PLANS[layout];
  if (!known.has(layout) && plan) known.set(layout, new Streets(plan));
  return known.get(layout);
}

const ways = new Map<string, Ways>();

/** The ways to the doors of a village of that layout, worked out at its first alarm. */
export function waysOf(layout: string): Ways {
  let known = ways.get(layout);
  if (!known) {
    known = new Ways(PLANS[layout]?.walls ?? [], PLANS[layout]?.doors ?? []);
    ways.set(layout, known);
  }
  return known;
}
