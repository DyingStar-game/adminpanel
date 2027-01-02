import type { Standing } from '@dyingstar-admin/schemas';
import { below, Days, seedOf, seenAt, type Day, type Seen } from './plan';
import { comeOut, OVER_S, takeShelter, type Alarm, type WayFrom } from './alert';
import { streetsOf, waysOf, type Streets } from './streets';

/** What the game starts a village with, before a player ever came near (`CrowdRules`). */
const UNVISITED = { shown: 300, curfew: 0, settled: 0.06, shift: 0, held: [] as number[] };
/**
 * Milliseconds of an image given to working out new days, and to moving people on. A big crowd out
 * walking is moved on by turns: from one image to the next, one walks a few centimetres.
 */
const AT_ONCE_MS = { days: 4, steps: 2 };
/** Citizens between two looks at the watch. */
const BATCH = { days: 20, steps: 128 };
/** Crowds kept: more than the villages one sees at once. */
const MOST_CROWDS = 8;

/** The people of a village the game shows, each where it has them. */
export class Crowd {
  /** Those whose day is known so far, by number. */
  readonly seen: Seen[] = [];
  private readonly days: (Day | undefined)[] = [];
  /** Until when each stays as they are, in seconds since 1970. */
  private readonly until: number[] = [];
  private last = 0;
  /** Who is moved on first at the next look. */
  private turn = 0;

  constructor(
    readonly seed: number,
    readonly shown: number,
    private readonly streets: Streets,
    private readonly plan: Days,
    private readonly rules: { day: number; shift: number },
    private readonly held: ReadonlySet<number>,
    private readonly wayFrom: WayFrom = () => undefined,
  ) {}

  /** Those down the mine at this hour of the village, by number. */
  miners(hour: number): number[] {
    const h = hour + this.rules.shift;
    return this.days.flatMap((day, citizen) => (day && below(day, h) ? [citizen] : []));
  }

  roleOf(citizen: number) {
    return this.days[citizen]?.role ?? 'villager';
  }

  get known() {
    return this.seen.length;
  }

  /** When this alarm was first raised: the game keeps it from the warning to its end. */
  private raised = 0;

  /** Puts each one where they are at this hour of the village, `now` in seconds since 1970. */
  look(hour: number, now: number, alarm?: Alarm & { hour: number }): void {
    this.learn();
    const { day, shift } = this.rules;
    if (now < this.last) this.until.fill(0);
    this.last = now;
    const out = alarm?.state === 'off';
    const bent = alarm && (!out || now - alarm.since < OVER_S) ? alarm : undefined;
    if (!bent) this.raised = 0;
    else if (!out) this.raised ||= bent.since;
    const [start, count] = [performance.now(), this.seen.length];
    for (let n = 0; n < count; n++) {
      if (n % BATCH.steps === 0 && performance.now() - start > AT_ONCE_MS.steps) return;
      const i = this.turn;
      this.turn = (i + 1) % count;
      if (!bent && now < (this.until[i] ?? 0)) continue;
      const [life, seen] = [this.days[i], this.seen[i]];
      if (!life || !seen) continue;
      // At the siren they are where their day had them then; once over they head where it has them now.
      seenAt(life, (bent && !out ? bent.hour : hour) + shift, this.streets, seen);
      if (bent && out) comeOut(seen, this.seed, i, this.wayFrom, bent.since, now);
      else if (bent) takeShelter(seen, this.seed, i, this.wayFrom, this.raised, now);
      this.until[i] = bent ? 0 : now + (seen.still * day) / 24;
    }
  }

  private learn(): void {
    const start = performance.now();
    while (this.seen.length < this.shown && performance.now() - start < AT_ONCE_MS.days)
      for (let n = 0; n < BATCH.days && this.seen.length < this.shown; n++) {
        const citizen = this.seen.length;
        // Whoever is an NPC at the moment is drawn as one.
        this.days.push(this.held.has(citizen) ? undefined : this.plan.of(citizen));
        this.seen.push({ x: 0, z: 0, dx: 0, dz: 0, hidden: true, still: 0 });
        this.until.push(0);
      }
  }
}

const crowds = new Map<string, Crowd>();

/** The crowd of a village, kept as long as the game says the same of it. */
export function crowdOf(
  id: string,
  { layout, crowd }: { layout: string; crowd: Standing['crowd'] },
  population: number,
  day: number,
): Crowd | undefined {
  const facts = crowd ?? {
    ...UNVISITED,
    seed: `0:${id}`,
    shown: Math.min(population, UNVISITED.shown),
  };
  const key = JSON.stringify([layout, day, facts]);
  const known = crowds.get(key);
  if (known) return known;
  const streets = streetsOf(layout);
  if (!streets) return undefined;
  const { curfew, settled, shift, held } = facts;
  const seed = seedOf(facts.seed);
  const plan = new Days({ seed, streets, day, rules: { curfew, settled } });
  const made = new Crowd(seed, facts.shown, streets, plan, { day, shift }, new Set(held), (from) =>
    waysOf(layout).from(from),
  );
  crowds.set(key, made);
  const [oldest] = crowds.keys();
  if (crowds.size > MOST_CROWDS && oldest !== undefined) crowds.delete(oldest);
  return made;
}
