import { describe, expect, it } from 'vitest';
import { POLITICAL_LEVELS } from '@/lib/organisations';
import { byRank, Hierarchy, levelAtZoom, type Power } from './powers';

const power = (id: string, level: Power['level'], parentId: string | null = null): Power => ({
  id,
  name: id,
  level,
  parentId,
});
/** Every level `social` has, one under the other. */
const ladder = POLITICAL_LEVELS.map((level, i) => power(level, level, POLITICAL_LEVELS[i + 1]));

describe('Hierarchy', () => {
  it('climbs every level of social', () => {
    const all = new Hierarchy(ladder);
    expect(all.levels).toEqual(POLITICAL_LEVELS);
    expect(all.chain('commune').map((p) => p.level)).toEqual(POLITICAL_LEVELS);
    for (const level of POLITICAL_LEVELS) expect(all.at('commune', level)?.id).toBe(level);
    expect(all.children('region').map((p) => p.id)).toEqual(['department']);
  });

  it('accepts skipped levels and lone communes', () => {
    const some = new Hierarchy([
      power('ares', 'federation'),
      power('M1', 'commune', 'ares'),
      power('free', 'commune'),
    ]);
    // Seen from the regions, M1 has none: it stands for itself.
    expect(some.at('M1', 'region')?.id).toBe('M1');
    expect(some.at('M1', 'federation')?.id).toBe('ares');
    expect(some.at('free', 'federation')?.id).toBe('free');
    expect(some.at(null, 'commune')).toBeUndefined();
  });

  it('survives a cycle and a missing parent', () => {
    const odd = new Hierarchy([
      power('a', 'commune', 'b'),
      power('b', 'region', 'a'),
      power('c', 'commune', 'gone'),
    ]);
    expect(odd.chain('a').map((p) => p.id)).toEqual(['a', 'b']);
    expect(odd.chain('c').map((p) => p.id)).toEqual(['c']);
  });
});

it('lists the highest first', () => {
  expect([...ladder].sort(byRank)[0]?.level).toBe('federation');
});

describe('levelAtZoom', () => {
  it('goes through every level as one steps back', () => {
    const seen = new Set<string | null>();
    for (let mpp = 10; mpp < 20_000; mpp *= 1.2) seen.add(levelAtZoom(POLITICAL_LEVELS, mpp));
    expect([...seen]).toEqual(POLITICAL_LEVELS);
  });

  it('knows only the levels there are', () => {
    expect(levelAtZoom([], 100)).toBeNull();
    expect(levelAtZoom(['commune'], 9000)).toBe('commune');
    expect(levelAtZoom(['commune', 'federation'], 10)).toBe('commune');
    expect(levelAtZoom(['commune', 'federation'], 3000)).toBe('federation');
  });
});
