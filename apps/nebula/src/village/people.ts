import { levelHeight } from '~/mine/floors';
import { dot, type V } from '@dyingstar-admin/schemas';
import { crowdOf } from '~/crowd/crowd';
import type { Clock } from '~/lib/sky';
import type { Role } from '~/crowd/plan';
import { frameAt, SOLID_FLOATS, type Town } from './town';
import { SEAT_UP } from './vehicle';

/**
 * A person, at their true size at every distance, like the buildings and vehicles around them:
 * from too far to be seen, the signs of the map tell where people are.
 */
const SIZE = { width: 0.55, height: 1.75 };
/** One coat for each role, so that one tells them apart at a glance; the legend shows the same. */
export const COATS: Record<Role, readonly [number, number, number]> = {
  villager: [0.9, 0.86, 0.78],
  merchant: [0.95, 0.65, 0.15],
  guard: [0.2, 0.4, 0.95],
  service: [0.3, 0.75, 0.55],
};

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

/** On the floors of a mine, which are drawn a little above the ground. */
const UNDERGROUND = 0.4;

/** Filled again for each image, never made anew. */
let solids = new Float32Array();

/**
 * The crowd of a village as solids, each citizen where the game has them at that moment
 * (`crowd/plan.ts`). Nobody where the village's plan is not known.
 */
export function peopleOf(
  { id, at, village, posts, floor }: Town,
  population: number,
  clock: Clock,
  /** Seconds since 1970. */
  now: number,
): Float32Array {
  const crowd = village && crowdOf(id, village, population, clock.day);
  if (!crowd) return new Float32Array();
  const alarm = village.alarm;
  crowd.look(
    clock.hourAt(at, now),
    now,
    alarm && { ...alarm, hour: clock.hourAt(at, alarm.since) },
  );
  if (solids.length < (crowd.known + posts.length) * SOLID_FLOATS)
    solids = new Float32Array(crowd.shown * SOLID_FLOATS);
  const { width, height } = SIZE;
  const [cos, sin] = [Math.cos(village.turn), Math.sin(village.turn)];
  let k = 0;
  for (let i = 0; i < crowd.known; i++) {
    const seen = crowd.seen[i];
    if (!seen || seen.hidden) continue;
    const size = Math.hypot(seen.dx, seen.dz) || 1;
    const [dx, dz] = [(seen.dx * width) / size, (seen.dz * width) / size];
    const [ux, uz] = [dx * cos + dz * sin, dz * cos - dx * sin];
    const coat = COATS[crowd.roleOf(i)];
    // Written in place: a list for each of thousands, at each image, would be thrown away.
    solids[k] = uz;
    solids[k + 1] = 0;
    solids[k + 2] = -ux;
    solids[k + 3] = 0;
    solids[k + 4] = height;
    solids[k + 5] = 0;
    solids[k + 6] = ux;
    solids[k + 7] = 0;
    solids[k + 8] = uz;
    solids[k + 9] = village.x + seen.x * cos + seen.z * sin;
    solids[k + 10] = height / 2;
    solids[k + 11] = village.z - seen.x * sin + seen.z * cos;
    solids[k + 12] = coat[0];
    solids[k + 13] = coat[1];
    solids[k + 14] = coat[2];
    solids[k + 15] = 1;
    k += SOLID_FLOATS;
  }
  // Down the mine, whoever is at work there now: one at each post, while there are both.
  const down = posts.length ? crowd.miners(clock.hourAt(at, now)).slice(0, posts.length) : [];
  down.forEach((citizen, i) => {
    const [x = 0, z = 0, level = 0] = posts[i] ?? [];
    if (floor !== null && level !== floor) return;
    const coat = COATS[crowd.roleOf(citizen)];
    const y = levelHeight(level, floor) + UNDERGROUND;
    solids.set([...facing(width, height, 0, 1), x, y + height / 2, z, ...coat, 1], k);
    k += SOLID_FLOATS;
  });
  return solids.subarray(0, k);
}

/** Someone the game has there, by name: an NPC, a player. */
export interface Someone {
  id?: string;
  at: V;
  /** `#rrggbb`. */
  color: string;
  /** Metres above the ground: the floor they are on. */
  up?: number;
}
/** Further than this from a town, they are not of it (metres). */
const REACH = 3_000;

/** How much of one stands above their seat (metres). */
const SITTING = 1.3;

/**
 * Those the game has in a town, each in the colour of their sign: where it has them, or sitting in
 * their seat when one of its vehicles says they are in it.
 */
export function named(
  { at, seated, below, cave }: Town,
  radius: number,
  someones: readonly Someone[],
): Float32Array {
  const { east, south } = frameAt(at);
  const { width, height } = SIZE;
  return new Float32Array(
    someones.flatMap(({ id, at: place, color, up = 0 }) => {
      const coat = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255);
      const seat = seated.find((s) => s.id === id);
      if (seat) {
        const basis = facing(width, SITTING, Math.sin(seat.turn), Math.cos(seat.turn));
        return [...basis, seat.x, SEAT_UP + SITTING / 2, seat.z, ...coat, 1];
      }
      const [x, z] = [dot(place, east) * radius, dot(place, south) * radius];
      if (dot(place, at) <= 0 || Math.hypot(x, z) > REACH) return [];
      const under = up < -2;
      if (cave && !under) return [];
      // Under the ground, on the floor they are on when the town draws it.
      const y = under ? (below ? below(up) + UNDERGROUND : UNDERGROUND) : up;
      return [...facing(width, height, 0, 1), x, y + height / 2, z, ...coat, 1];
    }),
  );
}
