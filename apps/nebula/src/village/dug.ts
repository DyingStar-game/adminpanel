/**
 * What is dug under the ground, as solids: floors and walls of the passages, opened from above like
 * the buildings. Shared by the mines and the caves.
 */
import { upright, type Solid } from './kit';

/** x, height (negative under the ground), z, in the frame of the town. */
export type P3 = readonly [number, number, number];

/** A passage from `a` to `b`, `half` wide on each side; a room when both are the same. */
export interface Tunnel {
  a: P3;
  b: P3;
  half: number;
  floor: string;
  wall: string;
}

const FLOOR_M = 0.3;
const THICK_M = 0.8;
/** Between two pieces of wall, along a passage. */
const STEP_M = 2.5;
/** Passages this far apart in height are on different levels: they do not open into each other. */
const LEVEL_M = 8;

const disc = ([x, y, z]: P3, half: number, tone: string): Solid => ({
  shape: 'cylinder',
  tone,
  matrix: upright([x, y, z], [2 * half, FLOOR_M, 2 * half]),
});

/** Whether a point of one passage's side lies in another: no wall is raised across it. */
function inside(x: number, y: number, z: number, { a, b, half }: Tunnel) {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const along = ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1);
  const t = Math.min(1, Math.max(0, along));
  return (
    Math.abs(y - (a[1] + (b[1] - a[1]) * t)) < LEVEL_M &&
    Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < half - 0.3
  );
}

/**
 * Around a passage: places of its edge, which way is out, and how much it climbs along it (metres
 * per metre); its two sides and rounded ends.
 */
function edge({ a, b, half }: Tunnel): [P3, number, number][] {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const heading = length ? Math.atan2(b[2] - a[2], b[0] - a[0]) : 0;
  const climb = length ? (b[1] - a[1]) / length : 0;
  const out: [P3, number, number][] = [];
  const at = (from: P3, angle: number, rise = 0) =>
    out.push([
      [from[0] + Math.cos(angle) * half, from[1], from[2] + Math.sin(angle) * half],
      angle,
      rise,
    ]);
  const along = Math.ceil(length / STEP_M);
  for (let i = 0; i < along; i++) {
    const t = (i + 0.5) / along;
    const middle: P3 = [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    // A wall runs a quarter turn back from its outward side: up the passage on one, down on the other.
    at(middle, heading + Math.PI / 2, climb);
    at(middle, heading - Math.PI / 2, -climb);
  }
  const round = Math.ceil((Math.PI * half) / STEP_M);
  for (let i = 0; i <= round; i++) {
    const turn = (i / round) * Math.PI - Math.PI / 2;
    at(b, heading + turn);
    at(a, heading + Math.PI + turn);
  }
  return out;
}

/**
 * Floors and walls of passages that open into one another. `rough` makes the walls uneven, as rock
 * is; the same from one drawing to the next.
 */
export function dugSolids(tunnels: readonly Tunnel[], height: number, rough = 0): Solid[] {
  const out: Solid[] = [];
  for (const tunnel of tunnels) {
    const { a, b, half, floor, wall } = tunnel;
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    out.push(disc(a, half, floor));
    if (length) {
      const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [sx, sz] = [(-dz / length) * 2 * half, (dx / length) * 2 * half];
      const middle = [a[0] + dx / 2, a[1] + dy / 2, a[2] + dz / 2];
      // Leaning with the slope, so that a ramp has no step.
      out.push({
        shape: 'box',
        tone: floor,
        matrix: [dx, dy, dz, 0, FLOOR_M, 0, sx, 0, sz, ...middle],
      });
      out.push(disc(b, half, floor));
    }
    for (const [[x, y, z], angle, climb] of edge(tunnel)) {
      if (tunnels.some((other) => other !== tunnel && inside(x, y, z, other))) continue;
      const uneven = 1 + rough * Math.sin(x * 2.3 + z * 1.7);
      const tall = height * uneven;
      const away = (THICK_M * uneven) / 2;
      const place = [x + Math.cos(angle) * away, y + tall / 2, z + Math.sin(angle) * away] as const;
      const run = STEP_M * 1.15;
      const thick = THICK_M * uneven;
      const [ox, oz] = [Math.cos(angle), Math.sin(angle)];
      out.push({
        shape: 'box',
        tone: wall,
        // Along the wall, up, and outwards.
        matrix: [oz * run, climb * run, -ox * run, 0, tall, 0, ox * thick, 0, oz * thick, ...place],
      });
    }
  }
  return out;
}
