import { apart, type Place, type Point, type Streets, type Way } from './streets';

/**
 * Where each citizen of a village is, worked out as the game does (`crowd_plan.gd`): nothing of it
 * is sent or saved, the seed of the village, the citizen's number and the hour say it all, on
 * the game's server, on each player's machine and here. `plan.test.ts` holds it against places the
 * game itself worked out; `pnpm game:check` tells when the game's own files changed.
 *
 * Left out, as they need what only the game has at the moment: the step aside for a player or
 * another citizen, storm alarms, and the days of a convoy or an inspection.
 */

const SHIFT_HOURS = 1.5;
const [WAKE, END, SLEEP] = [6, 17, 22];
const SCATTER = 6;
const STAND = 3;
const WALK = 2.2;
const EASE = 8;
const BRIGADE = 10;
const RANK_S = 1.5;
const BRIGADES = 3_000_000;
const FILE_SHARE = 0.6;
const BEATS = 3;
const BEAT = 4_000_000;
const ROUNDS_SHARE = 0.7;
const ROUNDS_PAUSE = 0.35;
const MUSTER_HOURS = 0.6;
const CURFEW_SPREAD_HOURS = 1;
const NIGHT_SHARE = 0.12;
const PAUSE_SHARE = 0.45;
const CORNERS = 110;
const CORNER = 5;
const CORNER_DRAWS = 16;
const BLOCK = 600;
const GROUP_RADIUS = 0.75;
const DOOR_S = 6;
const DEPART_S = 3;
const DOORSTEP = 0.9;
const OUTSIDE_SHARE = 0.25;
const YARD = 9;
const PACE = 1.4;
const WALK_S = { least: 3, most: 90, mostOfDay: 1 / 40 };
const CANTEEN_SHARE = 0.12;
const BAR_SHARE = 0.03;
const GROUPS_BEFORE = 12;
const MEAL = { from: 11.5, to: 14, wait: 0.1, inside: 0.35, furthest: 0.75 };
const ENTRY_OUT = 0.4;
const AIM = 0.8;
/** The posts of the services: the share of the village that holds them, and who keeps guard. */
const POSTS: Record<string, { share: number; guard?: true } | undefined> = {
  guard_post: { share: 0.015, guard: true },
  security_fire_station: { share: 0.005, guard: true },
  infirmary: { share: 0.006 },
  canteen: { share: 0.012 },
  bar: { share: 0.004 },
  retail_shop: { share: 0.006 },
  school: { share: 0.004 },
  municipal_services: { share: 0.008 },
  town_hall: { share: 0.005 },
  geology_department: { share: 0.004 },
  mine_administration: { share: 0.008 },
};

/** What the simulator decides of a village's days. */
export interface Rules {
  /** Itinerant workers are home by then; 0 without one. */
  curfew: number;
  /** Share of the production's people who hold their post for good. */
  settled: number;
}
export interface Village {
  seed: number;
  streets: Streets;
  /** Seconds. */
  day: number;
  rules: Rules;
}

/** 32 bits of two integers: the one source of chance of the plan. */
function mix(a: number, b: number): number {
  let z = (Math.imul(a, 0x9e3779b1) + Math.imul(b, 0x85ebca6b) + 0x27d4eb2f) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x7feb352d) >>> 0;
  z = Math.imul(z ^ (z >>> 15), 0x846ca68b) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}
export function seedOf(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  return hash;
}
/** From 0 to 1, always the same for a citizen and what is drawn. */
export const chance = (seed: number, citizen: number, what: number) =>
  mix(mix(seed, citizen), what) / 4294967296;

const mod = (value: number, by: number) => ((value % by) + by) % by;
const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
const sum = (a: Point, b: Point): Point => ({ x: a.x + b.x, z: a.z + b.z });
const less = (a: Point, b: Point): Point => ({ x: a.x - b.x, z: a.z - b.z });
const times = ({ x, z }: Point, by: number): Point => ({ x: x * by, z: z * by });
const HERE: Point = { x: 0, z: 0 };

interface Leg {
  a: Point;
  b: Point;
  /** Where they stand at each end, and their own line along the way, from its middle. */
  from: Point;
  to: Point;
  line: Point;
  /** Share of the way taken to go from one to the other. */
  ease: number;
  length: number;
  /** Worked out the first time they walk it. */
  way?: Way;
}
interface Meal {
  at: number;
  walk: number;
  step: number;
  spot: Point;
  door: Point;
  face: Point;
  out: Leg;
  back: Leg;
}
/** A citizen's day: all that does not depend on the hour. */
/** What a citizen is to the village: told by the post the game gives them. */
export const ROLES = ['villager', 'merchant', 'guard', 'service'] as const;
export type Role = (typeof ROLES)[number];
const SELLING: ReadonlySet<string> = new Set(['retail_shop', 'bar', 'canteen']);

export interface Day {
  /** Works at the village's mine. */
  miner: boolean;
  role: Role;
  room: Point;
  door: Point;
  doorstep: Point;
  face: Point;
  lag: number;
  outdoors: boolean;
  workAt: Point;
  yard: Point;
  wake: number;
  doorHours: number;
  leave: number;
  toWork: number;
  end: number;
  toLeisure: number;
  toHome: number;
  homeAt: number;
  sleep: number;
  morning: Leg;
  evening: Leg;
  back: Leg;
  chat: { a: Point; faceA: Point; faceB: Point };
  stroll?: { leg: Leg; loops: number };
  rounds?: { leg: Leg; from: number; laps: number };
  meal?: Meal;
}

/** A citizen at one moment, in the village's frame; the same one is filled again and again. */
export interface Seen {
  x: number;
  z: number;
  /** Where they look; not always a unit. */
  dx: number;
  dz: number;
  /** Asleep or inside at work: nobody sees them. */
  hidden: boolean;
  /** Hours for which nothing of it changes; 0 on the move. */
  still: number;
}

/** The nearest point of a building's edge to the street, a step outside. */
function entry([x0 = 0, z0 = 0, x1 = 0, z1 = 0]: readonly number[], from: Point): Point {
  const q = { x: clamp(from.x, x0, x1), z: clamp(from.z, z0, z1) };
  const away = less(from, q);
  const far = Math.hypot(away.x, away.z);
  if (far > 1e-5) return sum(q, times(away, ENTRY_OUT / far));
  const sides = [from.x - x0, x1 - from.x, from.z - z0, z1 - from.z];
  switch (sides.indexOf(Math.min(...sides))) {
    case 0:
      return { x: x0 - ENTRY_OUT, z: q.z };
    case 1:
      return { x: x1 + ENTRY_OUT, z: q.z };
    case 2:
      return { x: q.x, z: z0 - ENTRY_OUT };
    default:
      return { x: q.x, z: z1 + ENTRY_OUT };
  }
}

/** Works out the days of a village's citizens; what they share is kept from one to the next. */
export class Days {
  private readonly middles = new Map<string, Point>();
  private readonly kinds: Record<string, Place[]> = {};
  private readonly production: Place[];
  private readonly hour: number;

  constructor(private readonly village: Village) {
    const { places } = village.streets;
    for (const place of places) (this.kinds[place.kind] ??= []).push(place);
    this.production = (this.kinds.work ?? []).filter((p) => !POSTS[p.scene]);
    this.hour = village.day / 24;
  }

  /** The day of a citizen; nothing where nobody can live or no street leads anywhere. */
  of(citizen: number): Day | undefined {
    const { streets, rules } = this.village;
    const { hour } = this;
    const luck = (what: number) => this.luck(citizen, what);
    const brigade = (what: number) => this.luck(BRIGADES + Math.floor(citizen / BRIGADE), what);
    const pick = <T>(list: readonly T[] | undefined, draw: number) =>
      list?.[Math.floor(draw * list.length) % list.length];

    const home = pick(this.kinds.home, brigade(1));
    if (!home || streets.count === 0) return undefined;
    const leisure = pick(this.kinds.leisure, luck(3)) ?? home;
    const post = this.workOf(luck(2), brigade(2));
    const work = post ?? leisure;
    const guard = !!post && !!POSTS[post.scene]?.guard;
    const movesOn = !(post && POSTS[post.scene]) && luck(50) >= rules.settled;

    const rank = ((citizen % BRIGADE) * RANK_S) / hour;
    const beat = Math.floor(luck(48) * BEATS);
    const shift = guard
      ? (this.luck(BEAT + beat, 4) * 2 - 1) * SHIFT_HOURS
      : (brigade(4) * 2 - 1) * SHIFT_HOURS + rank;
    const lag = (guard ? beat === 0 : brigade(14) < NIGHT_SHARE) ? 12 : 0;

    const spot = this.scatter(citizen);
    const own = times(spot, WALK / SCATTER);
    const file = this.scatter(BRIGADES + Math.floor(citizen / BRIGADE));
    const line = guard
      ? own
      : sum(times(own, 1 - FILE_SHARE), times(file, (WALK / SCATTER) * FILE_SHARE));

    const rooms = home.rooms ?? [];
    const room = pick(rooms, rooms.length <= 2 ? brigade(8) : luck(8));
    const homeAt = pointOf(home);
    const door = room ? { x: room[2] ?? 0, z: room[3] ?? 0 } : streets.anchor(home);
    const doorstep = times(spot, (room ? DOORSTEP : STAND) / SCATTER);
    const onRounds = guard && luck(49) < ROUNDS_SHARE;
    const outdoors = onRounds || luck(9) < OUTSIDE_SHARE;
    const yard = times(spot, YARD / SCATTER);
    const street = streets.anchor(work);
    const workAt = outdoors ? street : work.bounds ? entry(work.bounds, street) : pointOf(work);
    const workSpot = outdoors ? yard : HERE;

    const block = CORNERS * Math.floor(citizen / BLOCK);
    const corner = block + Math.floor(luck(40) * CORNERS);
    const corners = { a: streets.node(this.cornerNode(corner)) };
    const here = this.inGroup(citizen, corner, 16, corners.a);

    const wake = WAKE + shift;
    const end = END + shift;
    const doorHours = room ? DOOR_S / hour : 0;
    const toWork = this.hours(door, workAt);
    const toLeisure = this.hours(workAt, corners.a);
    const toHome = this.hours(corners.a, door);
    let sleep = SLEEP + shift;
    if (rules.curfew > 0 && movesOn && lag === 0) {
      const soonest = end + toLeisure + toHome + doorHours + 0.1;
      const curfew = rules.curfew - brigade(52) * CURFEW_SPREAD_HOURS + rank;
      sleep = Math.min(sleep, Math.max(curfew, soonest));
    }
    const role: Role = guard
      ? 'guard'
      : !post || !POSTS[post.scene]
        ? 'villager'
        : SELLING.has(post.scene)
          ? 'merchant'
          : 'service';
    const out: Day = {
      role,
      miner: !!work.scene?.startsWith(MINE_SCENES),
      room: room ? { x: room[0] ?? 0, z: room[1] ?? 0 } : homeAt,
      door,
      doorstep,
      face: this.direction(citizen, 15),
      lag,
      outdoors,
      workAt,
      yard,
      wake,
      doorHours,
      leave: wake + doorHours + DEPART_S / hour,
      toWork,
      end,
      toLeisure,
      toHome,
      homeAt: sleep - doorHours,
      sleep,
      morning: this.leg(door, workAt, doorstep, workSpot, line),
      evening: this.leg(workAt, corners.a, workSpot, here.spot, line),
      back: this.leg(corners.a, door, here.spot, doorstep, line),
      chat: { a: sum(corners.a, here.spot), faceA: here.face, faceB: here.face },
    };

    if (onRounds) {
      const there = streets.node(this.cornerNode(BEAT + beat));
      const length = streets.length(workAt, there);
      const from = Math.max(wake + MUSTER_HOURS, out.leave + toWork);
      const onDuty = end - from;
      const lap = (2 * length) / (PACE * hour) / (1 - ROUNDS_PAUSE);
      if (length >= 10 && onDuty > 0) {
        const leg = this.leg(workAt, there, workSpot, line, line);
        out.rounds = { leg, from, laps: Math.max(1, Math.round(onDuty / lap)) };
      }
    } else {
      const canteen = streets.places.find((p) => p.scene === 'canteen');
      if (canteen && canteen !== work && luck(42) < CANTEEN_SHARE)
        out.meal = this.meal(citizen, canteen, workAt, workSpot, line);
    }

    const window = out.homeAt - toHome - (end + toLeisure);
    if (window > 0.02) {
      const next = block + ((corner - block + 1 + Math.floor(luck(41) * (CORNERS - 1))) % CORNERS);
      let b = streets.node(this.cornerNode(next));
      let there = this.inGroup(citizen, next, 18, b);
      const bar = streets.places.find((p) => p.scene === 'bar');
      if (bar && luck(46) < BAR_SHARE) {
        b = streets.anchor(bar);
        there = this.before(citizen, bar, 47);
      }
      const lap = Math.max((2 * streets.length(corners.a, b)) / (PACE * hour), 0.05);
      out.chat.faceB = there.face;
      out.stroll = {
        leg: this.leg(corners.a, b, here.spot, there.spot, line),
        loops: Math.max(1, Math.round((window * (1 - PAUSE_SHARE)) / lap)),
      };
    }
    return out;
  }

  private luck(who: number, what: number) {
    return chance(this.village.seed, who, what);
  }
  private scatter(who: number): Point {
    return {
      x: (this.luck(who, 5) * 2 - 1) * SCATTER,
      z: (this.luck(who, 6) * 2 - 1) * SCATTER,
    };
  }
  private direction(who: number, what: number): Point {
    const v = { x: this.luck(who, what) - 0.5, z: this.luck(who, what + 100) - 0.5 };
    const size = v.x * v.x + v.z * v.z;
    return size > 1e-6 ? times(v, 1 / Math.sqrt(size)) : { x: 0, z: -1 };
  }
  private workOf(draw: number, brigade: number): Place | undefined {
    let held = 0;
    for (const place of this.kinds.work ?? []) {
      const post = POSTS[place.scene];
      if (!post) continue;
      held += post.share;
      if (draw < held) return place;
    }
    const { production } = this;
    return production[Math.floor(brigade * production.length) % production.length];
  }
  private hours(a: Point, b: Point): number {
    const { streets, day } = this.village;
    const most = Math.max(WALK_S.most, day * WALK_S.mostOfDay);
    return clamp(streets.length(a, b) / PACE, WALK_S.least, most) / this.hour;
  }
  private leg(a: Point, b: Point, from: Point, to: Point, line: Point): Leg {
    const length = this.village.streets.length(a, b);
    const aside = Math.max(apart(from, line), apart(to, line));
    const ease = clamp(Math.max(EASE, aside * 2.5) / Math.max(length, 0.01), 0.02, 0.5);
    return { a, b, from, to, line, ease, length };
  }
  private cornerNode(corner: number): number {
    const { count } = this.village.streets;
    return Math.floor(this.luck(-1 - corner, 22) * count) % count;
  }
  /** Where a group stands from a point of the street: the first draw with nothing in the way. */
  private middle(group: number, street: Point): Point {
    const key = `${group}`;
    const known = this.middles.get(key);
    if (known) return known;
    const { streets } = this.village;
    let out = HERE;
    for (let draw = 0; draw < CORNER_DRAWS; draw++) {
      const far = CORNER * (draw < CORNER_DRAWS / 2 ? 1 : 0.5);
      const middle = times(this.direction(-1 - group, 23 + 200 * draw), far);
      const there = sum(street, middle);
      if (streets.isFree(there, GROUP_RADIUS + 0.4) && streets.isOpen(street, there)) {
        out = middle;
        break;
      }
    }
    this.middles.set(key, out);
    return out;
  }
  private inGroup(citizen: number, group: number, what: number, street: Point) {
    const out = this.direction(citizen, what + 1);
    return {
      spot: sum(this.middle(group, street), times(out, GROUP_RADIUS)),
      face: times(out, -1),
    };
  }
  /** In one of the groups that stand before a building. */
  private before(citizen: number, building: Place, what: number) {
    const { streets } = this.village;
    const group =
      1_000_000 +
      100 * streets.places.indexOf(building) +
      Math.floor(this.luck(citizen, what) * GROUPS_BEFORE);
    return this.inGroup(citizen, group, what, streets.anchor(building));
  }
  private meal(
    citizen: number,
    canteen: Place,
    workAt: Point,
    workSpot: Point,
    line: Point,
  ): Meal | undefined {
    const street = this.village.streets.anchor(canteen);
    const walk = this.hours(workAt, street);
    if (walk > MEAL.furthest) return undefined;
    const { spot, face } = this.before(citizen, canteen, 43);
    const stand = sum(street, spot);
    const door = canteen.bounds ? entry(canteen.bounds, street) : street;
    return {
      at: MEAL.from + (MEAL.to - MEAL.from) * this.luck(citizen, 45),
      walk,
      step: apart(stand, door) / (PACE * this.hour),
      spot: stand,
      door,
      face,
      out: this.leg(workAt, street, workSpot, spot, line),
      back: this.leg(street, workAt, spot, workSpot, line),
    };
  }
}

const pointOf = ({ at: [x = 0, z = 0] }: Place): Point => ({ x, z });

/** What the scenes of a mine's buildings are named after: who works there goes down. */
const MINE_SCENES = 'mine_';

/** Whether a miner is down their mine at an hour of the village's day: at work, and out of sight. */
export function below({ miner, lag, outdoors, leave, toWork, end }: Day, hour: number): boolean {
  const h = mod(hour + lag, 24);
  return miner && !outdoors && h >= leave + toWork && h < end;
}

/** Where a citizen is at an hour of the village's day (0 to 24), written into `out`. */
export function seenAt(day: Day, hour: number, streets: Streets, out: Seen): void {
  const h = mod(hour + day.lag, 24);
  const { wake, doorHours, leave, toWork, end, toLeisure, toHome, homeAt, sleep, chat } = day;
  if (h < wake) return hide(out, day.room, wake - h);
  if (h < wake + doorHours) return step(out, day.room, day.door, (h - wake) / doorHours);
  if (h < leave) return stand(out, day.door, day.doorstep, day.face, leave - h);
  if (h < leave + toWork) return walk(out, day.morning, (h - leave) / toWork, streets);
  if (h < end) {
    const { meal, rounds } = day;
    if (meal && h >= meal.at) {
      if (eat(out, meal, h - meal.at, streets)) return;
    }
    if (rounds && h >= rounds.from) {
      const x = ((h - rounds.from) * rounds.laps) / (end - rounds.from);
      return toAndFro(out, rounds.leg, x, ROUNDS_PAUSE, day.face, day.face, streets);
    }
    const next = meal && h < meal.at ? meal.at : rounds && h < rounds.from ? rounds.from : end;
    const still = Math.min(next, end) - h;
    if (!day.outdoors) return hide(out, day.workAt, still);
    return stand(out, day.workAt, day.yard, day.face, still);
  }
  if (h < end + toLeisure) return walk(out, day.evening, (h - end) / toLeisure, streets);
  const back = homeAt - toHome;
  if (h < back) {
    if (!day.stroll) return stand(out, chat.a, HERE, chat.faceA, back - h);
    const from = end + toLeisure;
    const x = ((h - from) * day.stroll.loops) / (back - from);
    return toAndFro(out, day.stroll.leg, x, PAUSE_SHARE, chat.faceA, chat.faceB, streets);
  }
  if (h < homeAt) return walk(out, day.back, (h - back) / toHome, streets);
  if (h < sleep) return step(out, day.door, day.room, (h - homeAt) / doorHours);
  // A new day starts at midnight: they are looked at again then.
  hide(out, day.room, 24 - h);
}

/** The meal, `x` hours after they left for it; false once back at work. */
function eat(out: Seen, meal: Meal, x: number, streets: Streets): boolean {
  if (x < meal.walk) {
    walk(out, meal.out, x / meal.walk, streets);
    return true;
  }
  x -= meal.walk;
  if (x < MEAL.wait) {
    stand(out, meal.spot, HERE, meal.face, MEAL.wait - x);
    return true;
  }
  x -= MEAL.wait;
  if (x < meal.step) {
    step(out, meal.spot, meal.door, x / meal.step);
    return true;
  }
  x -= meal.step;
  if (x < MEAL.inside) {
    hide(out, meal.door, MEAL.inside - x);
    return true;
  }
  x -= MEAL.inside;
  if (x < meal.step) {
    step(out, meal.door, meal.spot, x / meal.step);
    return true;
  }
  x -= meal.step;
  if (x >= meal.walk) return false;
  walk(out, meal.back, x / meal.walk, streets);
  return true;
}

function put(out: Seen, x: number, z: number, dx: number, dz: number, still: number) {
  out.x = x;
  out.z = z;
  out.dx = dx;
  out.dz = dz;
  out.hidden = false;
  out.still = still;
}
function hide(out: Seen, at: Point, still: number) {
  put(out, at.x, at.z, 0, 1, still);
  out.hidden = true;
}
const stand = (out: Seen, at: Point, spot: Point, face: Point, still: number) =>
  put(out, at.x + spot.x, at.z + spot.z, face.x, face.z, still);
function step(out: Seen, a: Point, b: Point, t: number) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  put(out, a.x + dx * t, a.z + dz * t, dx, dz, 0);
}

function toAndFro(
  out: Seen,
  leg: Leg,
  x: number,
  pause: number,
  faceA: Point,
  faceB: Point,
  streets: Streets,
) {
  const lap = mod(x, 1);
  const t = (1 - Math.abs(2 * lap - 1) - pause / 2) / (1 - pause);
  walk(out, leg, t, streets);
  const face = t <= 0 ? faceA : t >= 1 ? faceB : null;
  if (face) [out.dx, out.dz] = [face.x, face.z];
  else if (lap > 0.5) [out.dx, out.dz] = [-out.dx, -out.dz];
}

const ahead: [number, number] = [0, 0];
const now: [number, number] = [0, 0];
function walk(out: Seen, leg: Leg, t: number, streets: Streets) {
  const way = (leg.way ??= streets.way(leg.a, leg.b));
  const k = clamp(t, 0, 1);
  onWay(now, leg, way, k);
  // Where they head: a step ahead of them, or behind them at the end.
  const stride = Math.min(AIM / Math.max(leg.length, AIM), 1);
  const sign = k + stride <= 1 ? 1 : -1;
  onWay(ahead, leg, way, k + sign * stride);
  put(out, now[0], now[1], sign * (ahead[0] - now[0]), sign * (ahead[1] - now[1]), 0);
}

function onWay(out: [number, number], leg: Leg, { points, ends }: Way, k: number) {
  const last = ends.length - 1;
  const reached = k * (ends[last] ?? 0);
  let [low, high] = [Math.min(1, last), last];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (reached <= (ends[middle] ?? 0)) high = middle;
    else low = middle + 1;
  }
  const start = ends[low - 1] ?? 0;
  const span = (ends[low] ?? 0) - start;
  const t = span > 0 ? (reached - start) / span : 0;
  const { from, to, line, ease } = leg;
  const end = k > 1 - ease && k >= ease;
  const spot = end ? to : from;
  const s = k < ease ? k / ease : end ? (1 - k) / ease : 1;
  for (const axis of [0, 1] as const) {
    const a = points[2 * (low - 1) + axis] ?? 0;
    const b = points[2 * low + axis] ?? 0;
    const [own, side] = axis === 0 ? [spot.x, line.x] : [spot.z, line.z];
    out[axis] = a + (b - a) * t + own + (side - own) * s;
  }
}
