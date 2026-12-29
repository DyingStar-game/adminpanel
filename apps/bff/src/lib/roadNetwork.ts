import type { V } from '@dyingstar-admin/schemas';

/**
 * The shortest way by road between places. The game publishes roads in pieces, cut at the edges
 * of its tiles, without saying which ones meet: they do where they come close. They stop at the
 * outskirts of the villages, whose streets join them: a village is a crossroads.
 */
export interface Link {
  id: string;
  from: string;
  to: string;
}
export interface RoadWay {
  id: string;
  metres: number;
  line: V[];
}

/** A long stretch gets a point at least this often, for others to meet it halfway (metres). */
const STEP = 150;
/** Roads this close meet. */
const MEET = 100;
/** A village reaches the roads this far from its middle. */
const OUTSKIRTS = 1600;
/** Metres off the road count for more: one takes the road as soon as one can. */
const OFF_ROAD = 3;
/** Longer than this many times the straight line, no one would call it the road between them. */
const MOST_DETOUR = 3;

export function roadWays(
  roads: readonly (readonly V[])[],
  places: ReadonlyMap<string, V>,
  links: readonly Link[],
  radius: number,
): RoadWay[] {
  const points: V[] = [];
  /** A point that bends the line, not one added along a stretch. */
  const bends: boolean[] = [];
  const next: { to: number; cost: number }[][] = [];
  const metres = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;
  const at = (i: number) => points[i] as V;
  const add = (point: V, bend: boolean) => {
    bends.push(bend);
    next.push([]);
    return points.push(point) - 1;
  };
  const join = (a: number, b: number, cost: number) => {
    next[a]?.push({ to: b, cost });
    next[b]?.push({ to: a, cost });
  };

  for (const road of roads) {
    let last = -1;
    for (const point of road) {
      const before = last < 0 ? point : at(last);
      const steps = last < 0 ? 1 : Math.max(1, Math.ceil(metres(before, point) / STEP));
      for (let s = 1; s <= steps; s++) {
        const mix = (k: 0 | 1 | 2) => before[k] + ((point[k] - before[k]) * s) / steps;
        const i = add([mix(0), mix(1), mix(2)], s === steps);
        if (last >= 0) join(last, i, metres(at(last), at(i)));
        last = i;
      }
    }
  }
  const near = nearby(points, OUTSKIRTS / radius);
  points.forEach((point, i) => {
    for (const j of near(point)) {
      const gap = j > i ? metres(point, at(j)) : Infinity;
      if (gap <= MEET) join(i, j, gap);
    }
  });
  const crossroads = new Map<string, number>();
  for (const [id, place] of places) {
    const around = near(place).filter((j) => metres(place, at(j)) <= OUTSKIRTS);
    if (around.length === 0) continue;
    const middle = add(place, true);
    crossroads.set(id, middle);
    for (const j of around) join(middle, j, metres(place, at(j)) * OFF_ROAD);
  }

  return links.flatMap(({ id, from, to }) => {
    const [start, end] = [crossroads.get(from), crossroads.get(to)];
    if (start === undefined || end === undefined || start === end) return [];
    const most = metres(at(start), at(end)) * MOST_DETOUR;
    const path = shortest(start, end, most + 2 * OUTSKIRTS * OFF_ROAD);
    if (!path) return [];
    const long = path.reduce((sum, p, i) => sum + (i ? metres(at(path[i - 1] ?? p), at(p)) : 0), 0);
    if (long > most) return [];
    const kept = path.filter((p, i) => {
      const along =
        Math.abs(p - (path[i - 1] ?? p)) === 1 && Math.abs(p - (path[i + 1] ?? p)) === 1;
      return bends[p] || !along;
    });
    return [{ id, metres: long, line: kept.map(at) }];
  });

  /** A*: the straight line left to go is never more than the road. */
  function shortest(start: number, end: number, most: number): number[] | null {
    const cost = new Map([[start, 0]]);
    const from = new Map<number, number>();
    const done = new Set<number>();
    const open = new Heap();
    open.push(start, 0);
    for (let i = open.pop(); i !== undefined; i = open.pop()) {
      if (i === end) {
        const path = [end];
        for (let p = from.get(end); p !== undefined; p = from.get(p)) path.push(p);
        return path.reverse();
      }
      if (done.has(i)) continue;
      done.add(i);
      for (const { to, cost: step } of next[i] ?? []) {
        const total = (cost.get(i) ?? 0) + step;
        const whole = total + metres(at(to), at(end));
        if (whole > most || total >= (cost.get(to) ?? Infinity)) continue;
        cost.set(to, total);
        from.set(to, i);
        open.push(to, whole);
      }
    }
    return null;
  }
}

/** The points in the cells around a place, `reach` wide: all those within it, and some more. */
function nearby(points: readonly V[], reach: number): (place: V) => number[] {
  // Two cells under one number only bring points too far away, which the caller measures.
  const cell = (x: number, y: number, z: number) =>
    Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
  const cells = new Map<number, number[]>();
  const of = (n: number) => Math.floor(n / reach);
  points.forEach(([x, y, z], i) => {
    const key = cell(of(x), of(y), of(z));
    const held = cells.get(key);
    if (held) held.push(i);
    else cells.set(key, [i]);
  });
  const around = [-1, 0, 1];
  return ([x, y, z]) => {
    const keys = around.flatMap((a) =>
      around.flatMap((b) => around.map((c) => cell(of(x) + a, of(y) + b, of(z) + c))),
    );
    return [...new Set(keys)].flatMap((key) => cells.get(key) ?? []);
  };
}

/** Numbers, the lowest rank first. */
class Heap {
  private readonly items: { value: number; rank: number }[] = [];

  push(value: number, rank: number) {
    const { items } = this;
    let i = items.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      const parent = items[up];
      if (!parent || parent.rank <= rank) break;
      items[i] = parent;
      i = up;
    }
    items[i] = { value, rank };
  }

  pop(): number | undefined {
    const { items } = this;
    const first = items[0];
    const last = items.pop();
    if (first && last && items.length > 0) {
      let i = 0;
      for (;;) {
        let down = 2 * i + 1;
        if ((items[down + 1]?.rank ?? Infinity) < (items[down]?.rank ?? Infinity)) down++;
        const child = items[down];
        if (!child || child.rank >= last.rank) break;
        items[i] = child;
        i = down;
      }
      items[i] = last;
    }
    return first?.value;
  }
}
