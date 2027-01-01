import { upright, type Solid } from '~/village/kit';
import SETTINGS from './settings.json';
import { dug, minePlan, pointAt, type P3 } from './plan';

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
export function mineFloors({ seed, style, faces, limits }: MineState): Solid[] {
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
  plan.levels.forEach(({ station }, level) => {
    const { tone, y } = look(level);
    const { station_width_m: w, station_length_m: d } = SETTINGS;
    out.push(slab(tone, station[0], y, station[2], w, d));
  });
  for (const gallery of plan.galleries) {
    const far = reach.get(gallery.id);
    if (far === undefined) continue;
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
