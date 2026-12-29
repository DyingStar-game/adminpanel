import { normalize, type V } from '@dyingstar-admin/schemas';
import type { Body } from './bodies';
import motions from './motions.json';

interface Motion {
  /** Hours of its day. */
  hours: number;
  /** Degrees its axis leans by. */
  tilt: number;
  orbit?: {
    size: number;
    stretch: number;
    pace: number;
    /** Degrees, as the others below. */
    start: number;
    node: number;
    lean: number;
    nearest: number;
  };
}
const MOTIONS: Record<string, Motion | undefined> = motions;
/** Seconds of a crowd's day where nothing turns (`CrowdPlan.DAY_LENGTH_S`). */
const DAY_WITHOUT_SPIN = 1440;

const TURN = 2 * Math.PI;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const share = (turns: number) => turns - Math.floor(turns);
const aroundZ = ([x, y, z]: V, by: number): V => [
  x * Math.cos(by) - y * Math.sin(by),
  x * Math.sin(by) + y * Math.cos(by),
  z,
];
const aroundX = ([x, y, z]: V, by: number): V => [
  x,
  y * Math.cos(by) - z * Math.sin(by),
  y * Math.sin(by) + z * Math.cos(by),
];
const aroundY = ([x, y, z]: V, by: number): V => [
  x * Math.cos(by) + z * Math.sin(by),
  y,
  z * Math.cos(by) - x * Math.sin(by),
];

/** Where a body is from what it goes round (`KeplerOrbit.position_at`). */
function onOrbit(orbit: NonNullable<Motion['orbit']>, now: number): V {
  const { size, stretch, pace, start, node, lean, nearest } = orbit;
  const mean = share((radians(start) + pace * now) / TURN) * TURN;
  let angle = stretch > 0.8 ? Math.PI : mean;
  for (let i = 0; i < 16; i++)
    angle -= (angle - stretch * Math.sin(angle) - mean) / (1 - stretch * Math.cos(angle));
  const flat: V = [
    size * (Math.cos(angle) - stretch),
    0,
    size * Math.sqrt(1 - stretch * stretch) * Math.sin(angle),
  ];
  return aroundZ(aroundX(aroundZ(flat, radians(node)), radians(lean)), radians(nearest));
}

type Turning = Pick<Body, 'model' | 'parentId'>;

/** Towards its star, in the frame of a body that would not turn; nothing where it is not known. */
function towardsStar(body: Turning, bodies: ReadonlyMap<string, Body>, now: number): V | null {
  const at: V = [0, 0, 0];
  for (let b: Body | Turning | undefined = body; b;) {
    const parent: Body | undefined = b.parentId ? bodies.get(b.parentId) : undefined;
    const orbit = MOTIONS[b.model]?.orbit;
    if (!orbit) break;
    onOrbit(orbit, now).forEach((v, i) => (at[i as 0 | 1 | 2] -= v));
    b = parent;
  }
  const way = normalize(at);
  return way && aroundZ(way, -radians(MOTIONS[body.model]?.tilt ?? 0));
}

/**
 * Direction of the star seen from a body, in the body's own frame: where the players see it. The
 * game works it out from the time alone; the positions it saves are another service's, and may
 * be hours of sun away. Nothing for a body it says nothing of. `now` in seconds since 1970.
 */
export function sunOver(body: Turning, bodies: ReadonlyMap<string, Body>, now: number): V | null {
  const way = towardsStar(body, bodies, now);
  const day = dayOf(body);
  return way && aroundY(way, MOTIONS[body.model]?.hours ? -share(now / day) * TURN : 0);
}

const dayOf = ({ model }: Turning) => (MOTIONS[model]?.hours ?? 0) * 3600 || DAY_WITHOUT_SPIN;

/** The time the crowds and the NPCs of a body live by. */
export interface Clock {
  /** Seconds of a day. */
  day: number;
  /** Hour (0 to 24) at a place, noon when the star is highest; `now` in seconds since 1970. */
  hourAt: (place: V, now: number) => number;
}

/** As the game tells it (`Planet.solar_shift_s`): a moon keeps its own time, whatever the sun. */
export function clockOf(body: Turning, bodies: ReadonlyMap<string, Body>): Clock {
  const day = dayOf(body);
  const parent = body.parentId ? bodies.get(body.parentId) : undefined;
  const moon = !!parent && !parent.star;
  return {
    day,
    hourAt: ([x, , z], now) => {
      const star = moon ? null : towardsStar(body, bodies, now);
      if (!star || !MOTIONS[body.model]?.hours) return share(now / day) * 24;
      const ahead = Math.atan2(-z, x) - Math.atan2(-star[2], star[0]);
      return share(now / day + share(ahead / TURN + 0.5)) * 24;
    },
  };
}
