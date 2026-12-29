import { passersBy, steady } from '~/lib/traffic';
import { dot, type V } from '@dyingstar-admin/schemas';
import { frameAt, SOLID_FLOATS, type Town } from './town';

/** Metres walked in a second. */
const PACE = 1.4;
/** A person, and the least they measure on the screen (pixels). */
const SIZE = { width: 0.55, height: 1.75, pixels: 2.4 };
const COATS = [
  [0.93, 0.84, 0.7],
  [0.8, 0.55, 0.36],
  [0.55, 0.66, 0.78],
  [0.86, 0.86, 0.86],
] as const;

/** The basis of someone this large, looking to `x`, `z`. */
const facing = (width: number, height: number, x: number, z: number) => [
  z * width,
  0,
  -x * width,
  0,
  height,
  0,
  x * width,
  0,
  z * width,
];

/**
 * People along the streets of a town, as solids. The population is the simulation's; each one's
 * place is a drawing. Nobody when the town has no street to walk.
 */
export function peopleOf(
  { id, walks }: Town,
  population: number,
  seconds: number,
  metresPerPixel: number,
): Float32Array {
  const streets = walks.map((walk) => {
    const ends = [0];
    walk.points.forEach((to, i) => {
      const from = walk.points[i - 1];
      if (from) ends.push((ends.at(-1) ?? 0) + Math.hypot(to[0] - from[0], to[1] - from[1]));
    });
    return { ...walk, ends, length: ends.at(-1) ?? 0 };
  });
  const total = streets.reduce((sum, s) => sum + s.length, 0);
  if (total === 0) return new Float32Array();
  const count = passersBy(population);
  const out = new Float32Array(count * SOLID_FLOATS);
  const width = Math.max(SIZE.width, SIZE.pixels * metresPerPixel);
  const height = Math.max(SIZE.height, 1.6 * width);
  for (let i = 0; i < count; i++) {
    const luck = (what: string) => steady(`${id}/${i}${what}`);
    // Longer streets hold more people.
    let along = luck('street') * total;
    const street = streets.find((s) => (along -= s.length) < 0) ?? streets[0];
    if (!street) break;
    // There and back again, looking where they go.
    const lap =
      (luck('start') * 2 * street.length + seconds * PACE * (0.7 + 0.6 * luck('pace'))) %
      (2 * street.length);
    const way = lap < street.length ? 1 : -1;
    const at = lap < street.length ? lap : 2 * street.length - lap;
    const next = Math.max(
      1,
      street.ends.findIndex((end) => end >= at),
    );
    const [a, b] = [street.points[next - 1], street.points[next]];
    if (!a || !b) continue;
    const [start = 0, end = 1] = [street.ends[next - 1], street.ends[next]];
    const t = end > start ? (at - start) / (end - start) : 0;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const size = Math.hypot(dx, dz) || 1;
    // On one side or the other, not in the middle of the traffic.
    const side = (luck('side') < 0.5 ? -1 : 1) * street.width * (0.32 + 0.3 * luck('kerb'));
    const [x, z] = [a[0] + dx * t - (dz / size) * side, a[1] + dz * t + (dx / size) * side];
    const coat = COATS[Math.floor(luck('coat') * COATS.length)] ?? COATS[0];
    out.set(
      [
        ...facing(width, height, way * (dx / size), way * (dz / size)),
        x,
        height / 2,
        z,
        ...coat,
        1,
      ],
      i * SOLID_FLOATS,
    );
  }
  return out;
}

/** Someone the game has there, by name: an NPC, a player. */
export interface Someone {
  at: V;
  /** `#rrggbb`. */
  color: string;
  /** Metres above the ground: the floor they are on. */
  up?: number;
}
/** Further than this from a town, they are not of it (metres). */
const REACH = 3_000;
/** A person's least size on the screen, twice a passer-by's: one looks for them. */
const NAMED_PIXELS = 4.5;

/** Those the game has in a town, where it has them, each in the colour of their sign. */
export function named(
  { at }: Town,
  radius: number,
  someones: readonly Someone[],
  metresPerPixel: number,
): Float32Array {
  const { east, south } = frameAt(at);
  const width = Math.max(SIZE.width, NAMED_PIXELS * metresPerPixel);
  const height = Math.max(SIZE.height, 2.2 * width);
  return new Float32Array(
    someones.flatMap(({ at: place, color, up = 0 }) => {
      const [x, z] = [dot(place, east) * radius, dot(place, south) * radius];
      if (dot(place, at) <= 0 || Math.hypot(x, z) > REACH) return [];
      const coat = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255);
      return [...facing(width, height, 0, 1), x, up + height / 2, z, ...coat, 1];
    }),
  );
}
