import type { Mark } from './marks';
import type { Tool } from './subjects';

export interface Finding {
  id: string;
  group:
    'bodies' | 'powers' | 'resources' | 'places' | 'people' | 'corporations' | 'screens' | 'more';
  label: string;
  /** What tells it from another of the same name. */
  hint: string;
  mark?: Mark;
  tool?: Tool;
  person?: 'player' | 'npc';
}

const PER_GROUP = 6;
const GROUPS = ['bodies', 'powers', 'resources', 'places', 'screens'] as const;

/** Without case nor accents: "depot" finds "Dépôt". */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** The best few of each group: names that start so before names that only hold it. */
export function find(known: readonly Finding[], query: string): Finding[] {
  const q = plain(query.trim());
  if (!q) return [];
  const score = (f: Finding) => {
    const label = plain(f.label);
    if (label === q) return 0;
    if (label.startsWith(q)) return 1;
    if (label.includes(` ${q}`)) return 2;
    if (label.includes(q)) return 3;
    return plain(f.hint).startsWith(q) ? 4 : null;
  };
  const scored = known.flatMap((f) => {
    const s = score(f);
    return s === null ? [] : [{ f, s }];
  });
  return GROUPS.flatMap((group) =>
    scored
      .filter(({ f }) => f.group === group)
      .sort((a, b) => a.s - b.s || a.f.label.length - b.f.label.length)
      .slice(0, PER_GROUP)
      .map(({ f }) => f),
  );
}
