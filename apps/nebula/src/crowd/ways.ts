/**
 * The way on foot from anywhere in a village to the nearest of its doors, round its walls, after
 * the game's `crowd_shelters.gd`: cells of a metre, spread from every door at once.
 */
import type { Point } from './streets';

const MARGIN = 40;
const STRAIGHT = 10;
const ACROSS = 14;
const LOOK = 12;
const STEPS = [
  [1, 0, STRAIGHT],
  [-1, 0, STRAIGHT],
  [0, 1, STRAIGHT],
  [0, -1, STRAIGHT],
  [1, 1, ACROSS],
  [1, -1, ACROSS],
  [-1, 1, ACROSS],
  [-1, -1, ACROSS],
] as const;

export class Ways {
  private readonly x0: number;
  private readonly z0: number;
  private readonly w: number;
  private readonly h: number;
  private readonly full: Uint8Array;
  /** Of each cell, the next one towards its nearest door; -1 at a door, -2 where no way goes. */
  private readonly next: Int32Array;
  private readonly known = new Map<number, Point[]>();

  /** `walls` by row: z, then first and last x of each run; `doors` as x, z in turn. */
  constructor(walls: readonly (readonly number[])[], doors: readonly number[]) {
    const xs = [...walls.flatMap((row) => row.slice(1)), ...doors.filter((_, i) => i % 2 === 0)];
    const zs = [...walls.map(([z = 0]) => z), ...doors.filter((_, i) => i % 2 === 1)];
    const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), 0);
    const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), 0);
    this.x0 = Math.floor(least(xs)) - MARGIN;
    this.z0 = Math.floor(least(zs)) - MARGIN;
    this.w = Math.ceil(most(xs)) + MARGIN - this.x0;
    this.h = Math.ceil(most(zs)) + MARGIN - this.z0;
    this.full = new Uint8Array(this.w * this.h);
    for (const [z = 0, ...runs] of walls)
      for (let i = 0; i + 1 < runs.length; i += 2)
        for (let x = runs[i] ?? 0; x <= (runs[i + 1] ?? 0); x++)
          this.full[(z - this.z0) * this.w + x - this.x0] = 1;
    this.next = this.spread(doors);
  }

  private cell(x: number, z: number) {
    const [i, j] = [Math.floor(x) - this.x0, Math.floor(z) - this.z0];
    return i >= 0 && j >= 0 && i < this.w && j < this.h ? j * this.w + i : -1;
  }

  private middle(cell: number): Point {
    return { x: (cell % this.w) + this.x0 + 0.5, z: Math.floor(cell / this.w) + this.z0 + 0.5 };
  }

  private spread(doors: readonly number[]): Int32Array {
    const next = new Int32Array(this.w * this.h).fill(-2);
    const cost = new Int32Array(this.w * this.h).fill(0x7fffffff);
    // Buckets by distance, the nearest first: a step is at most `ACROSS` long.
    const buckets: number[][] = [[]];
    for (let i = 0; i + 1 < doors.length; i += 2) {
      const cell = this.cell(doors[i] ?? 0, doors[i + 1] ?? 0);
      if (cell < 0) continue;
      cost[cell] = 0;
      next[cell] = -1;
      buckets[0]?.push(cell);
    }
    for (let d = 0; d < buckets.length; d++)
      for (const cell of buckets[d] ?? []) {
        if (cost[cell] !== d) continue;
        const [i, j] = [cell % this.w, Math.floor(cell / this.w)];
        for (const [dx, dz, length] of STEPS) {
          const [x, z] = [i + dx, j + dz];
          if (x < 0 || z < 0 || x >= this.w || z >= this.h) continue;
          const to = z * this.w + x;
          // No corner of a wall is cut.
          if (this.full[to] || this.full[j * this.w + x] || this.full[z * this.w + i]) continue;
          if (d + length >= (cost[to] ?? 0)) continue;
          cost[to] = d + length;
          next[to] = cell;
          (buckets[d + length] ??= []).push(to);
        }
      }
    return next;
  }

  private sees(a: Point, b: Point) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2);
    for (let i = 1; i < steps; i++) {
      const cell = this.cell(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps);
      if (cell >= 0 && this.full[cell]) return false;
    }
    return true;
  }

  /** The cell here, or the closest around that leads to a door: one may stand against a wall. */
  private open(x: number, z: number) {
    for (let r = 0; r < 4; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const cell = this.cell(x + dx, z + dz);
          if (cell >= 0 && this.next[cell] !== -2) return cell;
        }
    return -1;
  }

  /** The turns of the way from there to its nearest door; nothing when no door can be reached. */
  from({ x, z }: Point): Point[] | undefined {
    const start = this.open(x, z);
    if (start < 0) return undefined;
    let way = this.known.get(start);
    if (!way) {
      const cells = [start];
      for (let c = this.next[start] ?? -1; c >= 0; c = this.next[c] ?? -1) cells.push(c);
      const points = cells.map((c) => this.middle(c));
      way = [points[0] as Point];
      for (let i = 0; i < points.length - 1;) {
        let to = Math.min(i + LOOK, points.length - 1);
        while (to > i + 1 && !this.sees(points[i] as Point, points[to] as Point)) to--;
        way.push(points[to] as Point);
        i = to;
      }
      this.known.set(start, way);
    }
    return [{ x, z }, ...way.slice(1)];
  }
}
