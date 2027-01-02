import { dugSolids, type Tunnel } from '~/village/dug';
import { upright, type Solid } from '~/village/kit';
import SETTINGS from './settings.json';
import { chance } from '~/crowd/plan';
import { directionAt, dug, minePlan, pointAt, type P3 } from './plan';

/** What the game saves of a mine, and its plan follows from. */
export interface MineState {
  seed: number;
  style: string;
  faces: Record<string, number>;
  limits: Record<string, number>;
}

/** The shallowest level first, then darker the deeper. */
const TONES = ['#d8b27a', '#b98a5c', '#9a6b48', '#7b5039', '#5f3c2e', '#4a2f27'];
const WALL = '#b7ada2';
/** Half the height of a gallery: one looks in over its walls. */
const WALL_M = 2.5;
/**
 * Between two levels as drawn: far less than in the game (60 to 90 m), so that they are all seen
 * at once, one under the other.
 */
const APART_M = 16;

/** Where a level is drawn: under the ground, or at its surface when shown alone. */
export const levelHeight = (level: number, only: number | null = null) =>
  only === null ? -level * APART_M : 0;

/**
 * A mine opened from above: its shaft, the station of each level and every gallery as far as it is
 * dug, each level under the one above it.
 */
export function mineFloors(
  { seed, style, faces, limits }: MineState,
  only: number | null = null,
): Solid[] {
  if (!seed) return [];
  const plan = minePlan(seed, style);
  const reach = dug(plan, faces, limits);
  const chosen = (level: number) => only === null || level === only;
  const tones = (level: number) => ({
    floor: TONES[Math.min(level, TONES.length - 1)] as string,
    wall: WALL,
  });
  const tunnels: Tunnel[] = [];
  plan.levels.forEach(({ station: [x, , z] }, level) => {
    if (!chosen(level)) return;
    const y = levelHeight(level, only);
    const half = Math.min(SETTINGS.station_width_m, SETTINGS.station_length_m) / 2;
    const long = Math.abs(SETTINGS.station_width_m - SETTINGS.station_length_m) / 2;
    tunnels.push({ a: [x - long, y, z], b: [x + long, y, z], half, ...tones(level) });
  });
  for (const gallery of plan.galleries) {
    const far = reach.get(gallery.id);
    if (far === undefined || !chosen(gallery.level)) continue;
    const y = levelHeight(gallery.level, only);
    const route: P3[] = gallery.points.filter((_, i) => (gallery.lengths[i] ?? 0) < far);
    route.push(pointAt(gallery, far));
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1] as P3, route[i] as P3];
      const half = SETTINGS.gallery_width_m / 2;
      tunnels.push({ a: [a[0], y, a[2]], b: [b[0], y, b[2]], half, ...tones(gallery.level) });
    }
  }
  /** The lift's cable, thin enough to hide no level. */
  const across = 1.5;
  const deep = only === null ? (plan.levels.length - 1) * APART_M : 0;
  return [
    {
      shape: 'cylinder',
      tone: '#55504c',
      matrix: upright([0, -deep / 2, 0], [across, deep + 0.5, across]),
    },
    ...dugSolids(tunnels, WALL_M),
  ];
}

/** As the game spaces its miners along a gallery, and away from the face being dug (`mine_crowd.gd`). */
const POSTS = { from: 7, every: 8, faceClear: 14, wall: 1, draw: 60, side: 61 };

/** x, z and the level it is on. */
export type Post = readonly [number, number, number];

/** Where the game puts the miners of a mine: by twos in each station, then along the galleries. */
export function minePosts({ seed, style, faces, limits }: MineState): Post[] {
  if (!seed) return [];
  const plan = minePlan(seed, style);
  const reach = dug(plan, faces, limits);
  const aside = SETTINGS.station_width_m * 0.5 - 3.5;
  const out: Post[] = plan.levels.flatMap(({ station: [x, , z] }, level) =>
    [-1, 1].flatMap((side): Post[] => [
      [x + side * aside, z - 2, level],
      [x + side * aside, z - 3.3, level],
    ]),
  );
  const wall = SETTINGS.gallery_width_m * 0.5 - POSTS.wall;
  for (const gallery of plan.galleries) {
    const far = (reach.get(gallery.id) ?? 0) - POSTS.faceClear;
    for (let along = POSTS.from, n = 0; along < far; n++) {
      const who = gallery.id * 1000 + n;
      const draw = chance(seed, who, POSTS.draw);
      const [dx, , dz] = directionAt(gallery, along);
      const side = (chance(seed, who, POSTS.side) < 0.5 ? 1 : -1) / (Math.hypot(dx, dz) || 1);
      const [x, , z] = pointAt(gallery, along);
      out.push([x - dz * side * wall, z + dx * side * wall, gallery.level]);
      along += POSTS.every * (0.8 + 0.4 * draw);
    }
  }
  return out;
}

/** How deep each level of a mine lies, metres. */
export const mineDepths = ({ seed, style }: MineState): number[] =>
  seed ? minePlan(seed, style).levels.map(({ y }) => Math.round(-y)) : [];
