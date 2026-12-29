import type { DustWall, V } from '@dyingstar-admin/schemas';
import type { Events } from '@dyingstar-admin/contracts/universesimulator';
import type { Mark } from './marks';
import type { Clock } from './sky';
import { wallReaches } from './weather';

/** What happens to villages, in the order it presses. */
export const EVENT_KINDS = ['wall', 'inspection', 'convoy', 'breakdown'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** How each is drawn, on the map as in the lists: its sign on a grid of 24, and its colour. */
export const EVENT_SIGNS: Record<EventKind, { color: string; path: string }> = {
  wall: {
    color: '#d8cfc4',
    path: 'M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2',
  },
  inspection: {
    color: '#3987e5',
    path: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
  },
  convoy: {
    color: '#199e70',
    path: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  },
  breakdown: {
    color: '#d95926',
    path: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  },
};

/** The kinds drawn days ahead; the others are known when they come. */
export const FORESEEN = ['inspection', 'convoy'] as const satisfies readonly EventKind[];

/** Something a village lives through; moments in seconds since 1970. */
export interface Happening {
  id: string;
  kind: EventKind;
  villageId: string;
  village: string;
  from: number;
  /** None: until someone puts an end to it. */
  to: number | null;
  /** What broke down. */
  machine?: { en: string; fr: string };
}

/** Hour of the village's day a convoy passes at (`CrowdRules.CONVOY_HOUR`). */
const CONVOY_HOUR = 10;
/** Hours of that day until its last newcomers are on their way to their bunk. */
const CONVOY_LASTS = 1;

/** When the convoy drawn for the moment `at` passes, by the village's own sun. */
export function convoyPasses(at: number, place: V, { day, hourAt }: Clock): number {
  return at + ((CONVOY_HOUR - hourAt(place, at)) / 24) * day;
}

/** All that is under way or to come over the villages of a body, the first first. */
export function happenings(
  events: Events | undefined,
  walls: readonly (DustWall & { origin: V })[],
  marks: readonly Mark[],
  clock: Clock,
  radius: number,
  now: number,
): Happening[] {
  const villages = new Map(marks.filter((m) => m.kind === 'village').map((m) => [m.id, m]));
  const all: Happening[] = [];
  const add = (event: Omit<Happening, 'village'>, village: Mark | undefined) => {
    if (village && (event.to === null || event.to > now))
      all.push({ ...event, village: village.name ?? '' });
  };
  for (const { villageId, from, to } of events?.inspections ?? [])
    add(
      { id: `inspection/${villageId}/${from}`, kind: 'inspection', villageId, from, to },
      villages.get(villageId),
    );
  for (const { villageId, at } of events?.convoys ?? []) {
    const village = villages.get(villageId);
    if (!village) continue;
    const from = convoyPasses(at, village.at, clock);
    const to = from + (CONVOY_LASTS / 24) * clock.day;
    add({ id: `convoy/${villageId}/${at}`, kind: 'convoy', villageId, from, to }, village);
  }
  for (const { id, villageId, machine, since } of events?.breakdowns ?? [])
    add(
      { id, kind: 'breakdown', villageId, machine, from: since, to: null },
      villages.get(villageId),
    );
  for (const wall of walls)
    for (const village of villages.values()) {
      const seconds = wallReaches(wall, wall.origin, village.at, radius, now);
      if (seconds === null || now + seconds > wall.diesAt) continue;
      const villageId = village.id;
      add(
        {
          id: `${wall.id}/${villageId}`,
          kind: 'wall',
          villageId,
          from: now + seconds,
          to: wall.diesAt,
        },
        village,
      );
    }
  return all.sort((a, b) => a.from - b.from);
}

/** Those one asks about: a kind, or all, begun before `until`. */
export const chosen = (events: readonly Happening[], kind: EventKind | null, until: number) =>
  events.filter((e) => (!kind || e.kind === kind) && e.from <= until);

/** What the map announces: a day ahead, more would put a sign over every village. */
export const SOON_S = 86_400;

/** At each of `slots` steps until `until`, how many villages live through a kind of event. */
export function spread(
  events: readonly Happening[],
  kind: EventKind,
  now: number,
  until: number,
  slots: number,
): number[] {
  const step = (until - now) / slots;
  const counts = new Array<number>(slots).fill(0);
  for (const event of events) {
    if (event.kind !== kind) continue;
    const first = Math.max(0, Math.floor((event.from - now) / step));
    const last = Math.min(slots - 1, Math.floor(((event.to ?? until) - now) / step));
    for (let i = first; i <= last; i++) counts[i] = (counts[i] ?? 0) + 1;
  }
  return counts;
}
