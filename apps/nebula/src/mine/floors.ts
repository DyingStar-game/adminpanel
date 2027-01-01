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
/** A hair apart, so that an upper level covers those under it. */
const LIFT = { top: 0.4, step: 0.03, thick: 0.05 };

const slab = (tone: string, x: number, y: number, z: number, w: number, d: number, turn = 0) =>
  ({
    shape: 'box',
    tone,
    matrix: upright([x, y, z], [w, LIFT.thick, d], turn),
  }) as const;

/**
 * A mine seen from above, laid on the ground: its shaft, the station of each level and the floor of
 * every gallery as far as it is dug, each where it lies under the ground.
 */
export function mineFloors(
  { seed, style, faces, limits }: MineState,
  only: number | null = null,
): Solid[] {
  if (!seed) return [];
  const plan = minePlan(seed, style);
  const reach = dug(plan, faces, limits);
  const look = (level: number) => ({
    tone: TONES[Math.min(level, TONES.length - 1)] as string,
    y: LIFT.top - level * LIFT.step,
  });
  const radius = SETTINGS.shaft_radius_m * 2;
  const out: Solid[] = [
    {
      shape: 'cylinder',
      tone: '#1d1a18',
      matrix: upright([0, LIFT.top + LIFT.step, 0], [radius, LIFT.thick, radius]),
    },
  ];
  const chosen = (level: number) => only === null || level === only;
  plan.levels.forEach(({ station }, level) => {
    if (!chosen(level)) return;
    const { tone, y } = look(level);
    const { station_width_m: w, station_length_m: d } = SETTINGS;
    out.push(slab(tone, station[0], y, station[2], w, d));
  });
  for (const gallery of plan.galleries) {
    const far = reach.get(gallery.id);
    if (far === undefined || !chosen(gallery.level)) continue;
    const { tone, y } = look(gallery.level);
    const route: P3[] = gallery.points.filter((_, i) => (gallery.lengths[i] ?? 0) < far);
    route.push(pointAt(gallery, far));
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1] as P3, route[i] as P3];
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const width = SETTINGS.gallery_width_m;
      // A little long, so that a bend leaves no notch.
      const length = Math.hypot(dx, dz) + width / 2;
      const turn = Math.atan2(-dz, dx);
      out.push(slab(tone, a[0] + dx / 2, y, a[2] + dz / 2, length, width, turn));
    }
  }
  return out;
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
