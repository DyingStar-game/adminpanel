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

const lengthOf = (way: readonly Point[]) =>
  way
    .slice(1)
    .reduce(
      (sum, p, i) => sum + Math.hypot(p.x - (way[i] as Point).x, p.z - (way[i] as Point).z),
      0,
    );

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

/** Puts them that many metres along a way. */
function move(seen: Seen, way: readonly Point[], metres: number) {
  let left = metres;
  for (let i = 1; i < way.length; i++) {
    const [from, to] = [way[i - 1] as Point, way[i] as Point];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (left <= length || i === way.length - 1) {
      const share = length ? Math.min(1, left / length) : 1;
      seen.x = from.x + (to.x - from.x) * share;
      seen.z = from.z + (to.z - from.z) * share;
      seen.dx = to.x - from.x;
      seen.dz = to.z - from.z;
      break;
    }
    left -= length;
  }
  seen.hidden = false;
  seen.still = 0;
}

/** The way from a place to its nearest door (`Ways.from`). */
export type WayFrom = (from: Point) => readonly Point[] | undefined;

/** `seen` is where their day had them at the siren; bends it to where they are `now`. */
export function takeShelter(
  seen: Seen,
  seed: number,
  citizen: number,
  wayFrom: WayFrom,
  since: number,
  now: number,
) {
  const from = { x: seen.x, z: seen.z };
  const way = !seen.hidden && wayFrom(from);
  if (!way) return;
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
  const run = Math.max(0, now - runs) * pace;
  if (run >= lengthOf(way)) {
    seen.hidden = true;
    seen.still = 0;
  } else move(seen, way, run);
}

/** `seen` is where their day has them `now`; bends it while they come back out to it. */
export function comeOut(
  seen: Seen,
  seed: number,
  citizen: number,
  wayFrom: WayFrom,
  since: number,
  now: number,
) {
  const way = !seen.hidden && wayFrom({ x: seen.x, z: seen.z });
  if (!way) return;
  const back = [...way].reverse();
  const out = since + chance(seed, citizen, SALT.return) * RETURN_S;
  if (now < out) {
    seen.hidden = true;
    seen.still = 0;
  } else if ((now - out) * WALK < lengthOf(back)) move(seen, back, (now - out) * WALK);
}
