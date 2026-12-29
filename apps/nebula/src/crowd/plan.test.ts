import { describe, expect, it } from 'vitest';
import samples from './samples.json';
import { Days, seedOf, seenAt, type Seen } from './plan';
import { streetsOf, type Streets } from './streets';

/** As `scripts/crowd_export.gd` asks the game. */
const RULES = { curfew: 22, settled: 0.06 };
const seed = seedOf('0:sample');

describe.each(Object.entries(samples))('the crowd of %s', (layout, rows) => {
  const streets = streetsOf(layout) as Streets;

  it('is where the game puts it, to a step', () => {
    const days = new Map(
      [...new Set(rows.map(([day = 0]) => day))].map((day) => [
        day,
        new Days({ seed, streets, day, rules: RULES }),
      ]),
    );
    const seen: Seen = { x: 0, z: 0, dx: 0, dz: 0, hidden: false, still: 0 };
    const wrong = rows.filter(([day = 0, hour = 0, citizen = 0, x = 0, z = 0, hidden]) => {
      const life = days.get(day)?.of(citizen);
      if (!life) return true;
      seenAt(life, hour, streets, seen);
      // The game counts the height of a doorstep, 15 cm, as part of the way.
      return Math.hypot(seen.x - x, seen.z - z) > 0.2 || Number(seen.hidden) !== hidden;
    });
    expect(rows.length).toBeGreaterThan(1000);
    expect(wrong).toEqual([]);
  });
});
