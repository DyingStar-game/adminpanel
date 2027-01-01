/**
 * A village's people during its storm alarm, after the game's `crowd_alert.gd`: they hear of it,
 * take a moment, run to the nearest door and stay in; once it is over they come out one after the
 * other. The same draws as the game, but run in a straight line, with no queue at the doors.
 */
import { chance, type Seen } from './plan';
import type { Point } from './streets';

const NEWS = { apart: 45, speed: 9, most: 3.5, late: 0.7 };
const RUN = { metresPerSecond: 3, more: 1.25 };
const WALK = 1.4;
/** They come out over this long once it is over, and everyone is back to their day after that. */
const RETURN_S = 90;
export const OVER_S = RETURN_S + 400;
const SALT = { react: 50, pace: 51, return: 52, notice: 53, mood: 54, news: 56 };

/** The alarm as the game saves it for a village; `since` in seconds since 1970. */
export interface Alarm {
  state: string;
  since: number;
}

export const nearest = (doors: readonly number[], { x, z }: Point): Point | undefined => {
  let best: Point | undefined;
  let away = Infinity;
  for (let i = 0; i + 1 < doors.length; i += 2) {
    const [dx, dz] = [(doors[i] ?? 0) - x, (doors[i + 1] ?? 0) - z];
    if (dx * dx + dz * dz < away) {
      away = dx * dx + dz * dz;
      best = { x: doors[i] ?? 0, z: doors[i + 1] ?? 0 };
    }
  }
  return best;
};

/** How long the news takes to reach a place: from the nearest of those who hear first. */
function news(seed: number, { x, z }: Point) {
  const [col, row] = [Math.floor(x / NEWS.apart), Math.floor(z / NEWS.apart)];
  let away = Infinity;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const key = ((col + dx) * 73856093) ^ ((row + dz) * 19349663);
      const first = {
        x: (col + dx + chance(seed, key, SALT.news)) * NEWS.apart,
        z: (row + dz + chance(seed, key, SALT.news + 1)) * NEWS.apart,
      };
      away = Math.min(away, Math.hypot(first.x - x, first.z - z));
    }
  return Math.min(away / NEWS.speed, NEWS.most);
}

function move(seen: Seen, from: Point, to: Point, share: number) {
  seen.x = from.x + (to.x - from.x) * share;
  seen.z = from.z + (to.z - from.z) * share;
  seen.dx = to.x - from.x;
  seen.dz = to.z - from.z;
  seen.hidden = false;
  seen.still = 0;
}

/** `seen` is where their day had them at the siren; bends it to where they are `now`. */
export function takeShelter(
  seen: Seen,
  seed: number,
  citizen: number,
  doors: readonly number[],
  since: number,
  now: number,
) {
  const from = { x: seen.x, z: seen.z };
  const door = !seen.hidden && nearest(doors, from);
  if (!door) return;
  const draw = (salt: number) => chance(seed, citizen, salt);
  const slow = draw(SALT.react);
  const mood = draw(SALT.mood);
  // Some bolt at once, some stay frozen, some start; the others look for what comes.
  const loss =
    mood < 0.15
      ? 0.3 + slow * 0.4
      : mood < 0.35
        ? 3 + slow * 2.5
        : mood < 0.5
          ? 2.4 + slow
          : 1.6 + slow * slow * 3;
  const runs = since + news(seed, from) + draw(SALT.notice) * NEWS.late + loss;
  const pace = RUN.metresPerSecond * (1 + (RUN.more - 1) * draw(SALT.pace));
  const length = Math.hypot(door.x - from.x, door.z - from.z);
  const share = length ? (Math.max(0, now - runs) * pace) / length : 1;
  if (share >= 1) {
    seen.hidden = true;
    seen.still = 0;
  } else move(seen, from, door, share);
}

/** `seen` is where their day has them `now`; bends it while they come back out to it. */
export function comeOut(
  seen: Seen,
  seed: number,
  citizen: number,
  doors: readonly number[],
  since: number,
  now: number,
) {
  const to = { x: seen.x, z: seen.z };
  const door = !seen.hidden && nearest(doors, to);
  if (!door) return;
  const out = since + chance(seed, citizen, SALT.return) * RETURN_S;
  const length = Math.hypot(to.x - door.x, to.z - door.z);
  if (now < out) {
    seen.hidden = true;
    seen.still = 0;
  } else if ((now - out) * WALK < length) move(seen, door, to, ((now - out) * WALK) / length);
}
