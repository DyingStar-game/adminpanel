/**
 * The plan of a village mine: a shaft, levels along it, galleries leaving each. A copy of the game's
 * `mine_layout.gd`, line by line, so that a mine's seed gives here what it gives there. In the
 * mine's own frame, metres: y up, the ground at 0, galleries leaving the shaft towards -z.
 */
import SETTINGS from './settings.json';
import { Random } from './random';

const STEP = 8;
const STATION_PAST_FLAT = 1;

export type P3 = readonly [number, number, number];

export interface Gallery {
  id: number;
  level: number;
  parent: number;
  branch: number;
  points: P3[];
  lengths: number[];
  initial: number;
}

export interface MinePlan {
  style: string;
  depth: number;
  levels: { y: number; station: P3; hub: P3 }[];
  galleries: Gallery[];
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function minePlan(seed: number, forced = ''): MinePlan {
  const s = SETTINGS;
  const rng = new Random(seed);
  // Always drawn: the rest of the seed stays put.
  let style = rng.float() < 0.5 ? 'chaotic' : 'straight';
  if (forced === 'straight' || forced === 'chaotic') style = forced;
  const depth = Math.round(rng.between(s.depth_min_m, Math.max(s.depth_min_m, s.depth_max_m)));
  const heights: number[] = [];
  for (let y = -s.first_level_m; y > -depth + s.level_spacing_min_m * 0.75;) {
    heights.push(y);
    y -= rng.between(s.level_spacing_min_m, s.level_spacing_max_m);
  }
  heights.push(-depth);
  const half = s.station_length_m * 0.5;
  const levels = heights.map((y) => {
    const z = -(s.shaft_flat_m - STATION_PAST_FLAT + half);
    return { y, station: [0, y, z] as P3, hub: [0, y, z - (half - 2)] as P3 };
  });
  const plan: MinePlan = { style, depth, levels, galleries: [] };
  levels.forEach((level, index) => {
    const count = rng.whole(s.galleries_min, Math.max(s.galleries_min, s.galleries_max));
    for (let i = 0; i < count; i++) {
      let heading: number;
      if (style === 'straight') {
        const fan = radians(s.straight_fan_deg);
        const share = (2 * fan) / count;
        heading = -fan + share * (i + 0.5) + share * 0.3 * rng.between(-1, 1);
      } else heading = radians(s.chaotic_spread_deg) * rng.between(-1, 1);
      addGallery(plan, rng, index, -1, 0, level.hub, heading);
    }
  });
  if (style !== 'chaotic') return plan;
  // Side branches off the primary galleries, from the part dug at the start.
  for (const parent of [...plan.galleries]) {
    const branches = rng.whole(0, s.chaotic_branches_max);
    for (let i = 0; i < branches; i++) {
      if (parent.initial < 20) break;
      const at = rng.between(12, parent.initial - 4);
      const point = pointAt(parent, at);
      const side = rng.float() < 0.5 ? 1 : -1;
      const heading = headingAt(parent, at) + side * radians(rng.between(45, 100));
      addGallery(plan, rng, parent.level, parent.id, at, point, heading);
    }
  }
  return plan;
}

function addGallery(
  plan: MinePlan,
  rng: Random,
  level: number,
  parent: number,
  branch: number,
  start: P3,
  first: number,
) {
  const s = SETTINGS;
  const cap = s.gallery_cap_m;
  const points: P3[] = [start];
  const lengths = [0];
  let initial = Math.round(rng.between(s.initial_min_m, s.initial_max_m));
  if (parent >= 0) initial = Math.round(initial * 0.6);
  let travelled = 0;
  let point = start;
  let heading = first;
  const on = (direction: P3, metres: number) => {
    point = [
      point[0] + direction[0] * metres,
      point[1] + direction[1] * metres,
      point[2] + direction[2] * metres,
    ];
    travelled += Math.hypot(...direction) * metres;
    points.push(point);
    lengths.push(travelled);
  };
  const towards = (grade: number): P3 => [Math.sin(heading), grade, -Math.cos(heading)];
  if (plan.style === 'straight') {
    const direction = towards(s.straight_grade * rng.between(-1, 1));
    while (travelled < cap) on(direction, STEP);
  } else {
    let grade = 0;
    const turn = radians(s.chaotic_turn_deg);
    const limit = s.chaotic_grade;
    while (travelled < cap) {
      // A run of 8-20 m, then the heading and the grade wander.
      const run = rng.between(STEP, 20);
      const direction = towards(grade);
      const pieces = Math.ceil(run / STEP);
      for (let i = 0; i < pieces; i++) on(direction, run / pieces);
      heading += rng.between(-turn, turn) * 0.5;
      grade = Math.min(limit, Math.max(-limit, grade + rng.between(-0.08, 0.08)));
    }
  }
  const id = plan.galleries.length;
  const dug = Math.min(initial, cap);
  plan.galleries.push({ id, level, parent, branch, points, lengths, initial: dug });
}

const segment = ({ lengths }: Gallery, distance: number) => {
  let i = 1;
  while (i < lengths.length - 1 && (lengths[i] ?? 0) < distance) i++;
  return i;
};

export function pointAt(gallery: Gallery, distance: number): P3 {
  const { points, lengths } = gallery;
  const i = segment(gallery, distance);
  const [a, b] = [points[i - 1] as P3, points[i] as P3];
  const [from, to] = [lengths[i - 1] ?? 0, lengths[i] ?? 0];
  const t = Math.min(1, Math.max(0, (distance - from) / Math.max(to - from, 1e-9)));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function directionAt(gallery: Gallery, distance: number): P3 {
  const i = segment(gallery, distance);
  const [a, b] = [gallery.points[i - 1] as P3, gallery.points[i] as P3];
  const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...d) || 1;
  return [d[0] / length, d[1] / length, d[2] / length];
}

function headingAt(gallery: Gallery, distance: number) {
  const i = segment(gallery, distance);
  const [a, b] = [gallery.points[i - 1] as P3, gallery.points[i] as P3];
  return Math.atan2(b[0] - a[0], -(b[2] - a[2]));
}

/**
 * How far each gallery is dug: what it starts with plus what players mined (`faces`), never past what
 * the server measured (`limits`). A branch its parent does not reach yet is absent.
 */
export function dug(
  plan: MinePlan,
  faces: Readonly<Record<string, number>>,
  limits: Readonly<Record<string, number>>,
): Map<number, number> {
  const out = new Map<number, number>();
  for (const { id, parent, branch, initial } of plan.galleries) {
    const reach = Math.min(
      initial + (faces[id] ?? 0),
      SETTINGS.gallery_cap_m,
      limits[id] ?? Infinity,
    );
    if (parent >= 0 && (out.get(parent) ?? 0) < branch + 2) continue;
    if (reach >= 4) out.set(id, reach);
  }
  return out;
}
