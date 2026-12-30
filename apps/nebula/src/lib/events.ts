import type { DustWall, V } from '@dyingstar-admin/schemas';
import type { EventKind as ToldKind, Events } from '@dyingstar-admin/contracts/universesimulator';
import type { Mark } from './marks';
import type { Clock } from './sky';
import { wallReaches } from './weather';

/**
 * What events are about. Kinds may come by the dozen, named by whoever makes them; families stay
 * few: they are what one filters, colours and signs by. A family not listed here is `other`.
 */
export const FAMILIES = ['nature', 'security', 'people', 'technical', 'other'] as const;
export type Family = (typeof FAMILIES)[number];

/** How each is drawn, on the map as in the lists: its sign on a grid of 24, and its colour. */
export const FAMILY_SIGNS: Record<Family, { color: string; path: string }> = {
  nature: {
    color: '#d8cfc4',
    path: 'M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2',
  },
  security: {
    color: '#3987e5',
    path: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
  },
  people: {
    color: '#199e70',
    path: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  },
  technical: {
    color: '#d95926',
    path: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  },
  other: { color: '#a6a6ba', path: 'M12 5v8M12 18v.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20' },
};

interface Text {
  en: string;
  fr: string;
}

export interface EventKind {
  id: string;
  family: Family;
  name: Text;
  /** Known days ahead; the others are known when they come. */
  foreseen: boolean;
  /** How people plan one, told by the simulator; null when it does not say. */
  plan: ToldKind['plan'];
}

/** Something a village lives through; moments in seconds since 1970. */
export interface Happening {
  id: string;
  kind: EventKind;
  villageId: string;
  village: string;
  from: number;
  /** None: until someone puts an end to it. */
  to: number | null;
  /** What it bears on, such as the machine that broke down. */
  subject: Text | null;
  /** The plan it comes from, to call it off by. */
  planned: string | null;
  /** The scenario played it is part of. */
  run: { id: string; name: string } | null;
}

/** A wall of dust in the air is told by the weather, under the kind the simulator plans them by. */
const WALL: EventKind = {
  id: 'dust_wall',
  family: 'nature',
  name: { en: 'Dust wall', fr: 'Mur de poussière' },
  foreseen: false,
  plan: null,
};

const kindOf = ({ family, ...kind }: ToldKind): EventKind => ({
  ...kind,
  family: FAMILIES.find((f) => f === family) ?? 'other',
});

/** When an hour of a village's day comes, on the day the moment `at` is in, by its own sun. */
export const villageHour = (hour: number, at: number, place: V, { day, hourAt }: Clock) =>
  at + ((hour - hourAt(place, at)) / 24) * day;

export interface Told {
  kinds: EventKind[];
  /** Under way or to come, the first first. */
  events: Happening[];
}

/** All that happens to the villages of a body, whoever tells it and whatever its kind. */
export function happenings(
  told: Events | undefined,
  walls: readonly (DustWall & { origin: V })[],
  marks: readonly Mark[],
  clock: Clock,
  radius: number,
  now: number,
): Told {
  const villages = new Map(marks.filter((m) => m.kind === 'village').map((m) => [m.id, m]));
  const kinds = new Map([[WALL.id, WALL]]);
  for (const kind of told?.kinds ?? []) kinds.set(kind.id, kindOf(kind));
  const blown = kinds.get(WALL.id) ?? WALL;
  const events: Happening[] = [];
  for (const {
    id,
    kind: kindId,
    villageId,
    subject,
    planned,
    run,
    villageHour: hour,
    ...when
  } of told?.events ?? []) {
    const [village, kind] = [villages.get(villageId), kinds.get(kindId)];
    if (!village || !kind) continue;
    const from = hour ? villageHour(hour.at, when.from, village.at, clock) : when.from;
    const to = hour ? from + (hour.lasts / 24) * clock.day : when.to;
    if (to === null || to > now)
      events.push({
        id,
        kind,
        villageId,
        village: village.name ?? '',
        from,
        to,
        subject,
        planned,
        run,
      });
  }
  for (const wall of walls)
    for (const { id: villageId, name, at } of villages.values()) {
      const seconds = wallReaches(wall, wall.origin, at, radius, now);
      if (seconds === null || now + seconds > wall.diesAt || wall.diesAt <= now) continue;
      const reaches = {
        from: now + seconds,
        to: wall.diesAt,
        subject: null,
        planned: null,
        run: null,
      };
      const id = `${wall.id}/${villageId}`;
      events.push({ id, kind: blown, villageId, village: name ?? '', ...reaches });
    }
  return { kinds: [...kinds.values()], events: events.sort((a, b) => a.from - b.from) };
}

/** Those one asks about: a family, or all, begun before `until`. */
export const chosen = (events: readonly Happening[], family: Family | null, until: number) =>
  events.filter((e) => (!family || e.kind.family === family) && e.from <= until);

/** Those under way: what is soon over first, then what waits for someone. */
export const underWay = (events: readonly Happening[], now: number) =>
  events
    .filter((e) => e.from <= now)
    .sort((a, b) => (a.to ?? Infinity) - (b.to ?? Infinity) || a.from - b.from);

/** The kinds met, the most frequent first. */
export function tally(events: readonly Happening[]): { kind: EventKind; count: number }[] {
  const counts = new Map<string, { kind: EventKind; count: number }>();
  for (const { kind } of events)
    counts.set(kind.id, { kind, count: (counts.get(kind.id)?.count ?? 0) + 1 });
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

/** What the map announces: a day ahead, more would put a sign over every village. */
export const SOON_S = 86_400;

/** The families of what a village lives through, and whether one of their events is under way. */
export type Announced = ReadonlyMap<string, ReadonlyMap<Family, boolean>>;

export function announce(events: readonly Happening[], now: number): Announced {
  const of = new Map<string, Map<Family, boolean>>();
  for (const { villageId, kind, from } of events) {
    const families = of.get(villageId) ?? new Map<Family, boolean>();
    families.set(kind.family, from <= now || (families.get(kind.family) ?? false));
    of.set(villageId, families);
  }
  return of;
}

/** At each of `slots` steps until `until`, how many events are under way. */
export function spread(
  events: readonly Happening[],
  now: number,
  until: number,
  slots: number,
): number[] {
  const step = (until - now) / slots;
  const counts = new Array<number>(slots).fill(0);
  for (const event of events) {
    const first = Math.max(0, Math.floor((event.from - now) / step));
    const last = Math.min(slots - 1, Math.floor(((event.to ?? until) - now) / step));
    for (let i = first; i <= last; i++) counts[i] = (counts[i] ?? 0) + 1;
  }
  return counts;
}

/** Hours from the soonest one may choose, for what has no hour of its own. */
const LATER_H = [0, 6, 12, 24, 48, 72, 168] as const;
const OPENINGS = 6;

/** A village as events are planned in it. */
export interface Ground {
  place: V;
  clock: Clock;
  /** Its events, known until `until`. */
  events: readonly Happening[];
  now: number;
  until: number;
}

/** Whether a kind has room at a moment, apart from the others as the simulator will check. */
const roomFor = ({ id, plan }: EventKind, events: readonly Happening[]) => {
  const apart = plan?.apart ?? 0;
  const same = events.filter((e) => e.kind.id === id);
  return (at: number) =>
    same.every(
      ({ from, to }) => to !== null && (at >= Math.max(from, to) + apart || at + apart <= from),
    );
};

/** An hour of a village's day, each day it comes from a moment to another. */
function* eachDay(hour: number, from: number, last: number, { place, clock }: Ground) {
  // Days are not all as long: the hour is looked for again on each.
  for (let near = from; near <= last + clock.day; near += clock.day) {
    const at = Math.ceil(villageHour(hour, villageHour(hour, near, place, clock), place, clock));
    if (at >= from && at <= last) yield at;
  }
}

const lastOf = ({ plan }: EventKind, { now, until }: Ground) =>
  Math.min(until, now + (plan?.farthest ?? 0));

/** The moments one may choose for an event of a kind, the first first. */
export function openings(kind: EventKind, ground: Ground): number[] {
  const { plan } = kind;
  if (!plan) return [];
  const soonest = ground.now + plan.ahead;
  const last = lastOf(kind, ground);
  const moments =
    plan.villageHour === null
      ? LATER_H.map((hours) => soonest + hours * 3600).filter((at) => at <= last)
      : [...eachDay(plan.villageHour, soonest, last, ground)];
  return moments.filter(roomFor(kind, ground.events)).slice(0, OPENINGS);
}

/** The first moment a kind has room from `wanted` on; null when it has none. */
export function nextOpening(kind: EventKind, ground: Ground, wanted: number): number | null {
  const { plan } = kind;
  if (!plan) return null;
  const last = lastOf(kind, ground);
  const from = Math.max(wanted, ground.now + plan.ahead);
  // There is room at once, or right after one of the others.
  const after = ground.events
    .flatMap((e) =>
      e.kind.id === kind.id && e.to !== null ? [Math.max(e.from, e.to) + plan.apart] : [],
    )
    .sort((a, b) => a - b);
  const moments =
    plan.villageHour === null
      ? [from, ...after].filter((at) => at >= from && at <= last)
      : [...eachDay(plan.villageHour, from, last, ground)];
  return moments.find(roomFor(kind, ground.events)) ?? null;
}

/** What is asked of the simulator: the soonest is for it to work out, time has passed since. */
export const wantedAt = ({ id, plan }: EventKind, at: number, now: number) =>
  at <= now + (plan?.ahead ?? 0) ? { kind: id } : { kind: id, from: Math.ceil(at) };
