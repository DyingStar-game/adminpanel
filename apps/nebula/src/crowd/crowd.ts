import type { Standing } from '@dyingstar-admin/schemas';
import { Days, seedOf, seenAt, type Day, type Seen } from './plan';
import { streetsOf, type Streets } from './streets';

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
  ) {}

  roleOf(citizen: number) {
    return this.days[citizen]?.role ?? 'villager';
  }

  get known() {
    return this.seen.length;
  }

  /** Puts each one where they are at this hour of the village, `now` in seconds since 1970. */
  look(hour: number, now: number): void {
    this.learn();
    const { day, shift } = this.rules;
    if (now < this.last) this.until.fill(0);
    this.last = now;
    const [start, count] = [performance.now(), this.seen.length];
    for (let n = 0; n < count; n++) {
      if (n % BATCH.steps === 0 && performance.now() - start > AT_ONCE_MS.steps) return;
      const i = this.turn;
      this.turn = (i + 1) % count;
      if (now < (this.until[i] ?? 0)) continue;
      const [life, seen] = [this.days[i], this.seen[i]];
      if (!life || !seen) continue;
      seenAt(life, hour + shift, this.streets, seen);
      this.until[i] = now + (seen.still * day) / 24;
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
  const made = new Crowd(seed, facts.shown, streets, plan, { day, shift }, new Set(held));
  crowds.set(key, made);
  const [oldest] = crowds.keys();
  if (crowds.size > MOST_CROWDS && oldest !== undefined) crowds.delete(oldest);
  return made;
}
