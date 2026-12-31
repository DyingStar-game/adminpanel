import type { ScenarioStep } from '@dyingstar-admin/contracts/universesimulator';
import { nextOpening, type EventKind, type Ground, type Happening } from './events';

export const MOST_STEPS = 12;
export const LONGEST_NAME = 80;

/** A step of a scenario, once placed in a village. */
export interface Placed {
  /** Null: the simulator no longer has this kind. */
  kind: EventKind | null;
  id: string;
  /** When it comes, in seconds since 1970; null when it cannot. */
  at: number | null;
  /** It comes later than written: the village had no room before. */
  late: boolean;
}

/** The kinds a person may plan; a scenario is played, or changed, by who may plan all of its own. */
export const plannable = (kinds: readonly EventKind[]) => kinds.filter((k) => k.plan?.allowed);
export const mayPlay = (steps: readonly ScenarioStep[], kinds: readonly EventKind[]) =>
  steps.every((s) => plannable(kinds).some((k) => k.id === s.kind));

/** How long an event of a kind lasts, from one that is known anywhere; null: until someone ends it. */
function lasts(kind: EventKind, events: readonly Happening[]) {
  const known = events.find((e) => e.kind.id === kind.id);
  if (!known) return 0;
  return known.to === null ? null : known.to - known.from;
}

/**
 * When each step comes in a village: after the one before it, or as soon as there is room, among what
 * already comes there and the steps before it.
 */
export function timeline(
  steps: readonly ScenarioStep[],
  kinds: readonly EventKind[],
  ground: Ground,
  /** Those of all the villages: how long each kind lasts. */
  known: readonly Happening[],
): Placed[] {
  const events = [...ground.events];
  let before = ground.now;
  return steps.map(({ kind: id, after }, i) => {
    const kind = kinds.find((k) => k.id === id) ?? null;
    const wanted = Math.max(before + after, ground.now + (kind?.plan?.ahead ?? 0));
    const at = kind && nextOpening(kind, { ...ground, events }, wanted);
    before = at ?? wanted;
    if (kind && at !== null) {
      const time = lasts(kind, known);
      events.push({
        id: `step-${i}`,
        kind,
        villageId: '',
        village: '',
        from: at,
        to: time === null ? null : at + time,
        subject: null,
        planned: null,
        run: null,
      });
    }
    // What comes at an hour of the day waits for it: that is no delay.
    const patience = kind?.plan?.villageHour == null ? 60 : ground.clock.day;
    return { kind, id, at, late: at !== null && at - wanted > patience };
  });
}

/** Units one writes a delay in, in seconds. */
export const UNITS = { minutes: 60, hours: 3600, days: 86_400 } as const;
export type Unit = keyof typeof UNITS;

/** A delay in the largest unit it is a whole number of. */
export function inUnit(seconds: number): { value: number; unit: Unit } {
  const unit =
    seconds === 0
      ? 'hours'
      : ((['days', 'hours'] as const).find((u) => seconds % UNITS[u] === 0) ?? 'minutes');
  return { value: Math.round(seconds / UNITS[unit]), unit };
}
