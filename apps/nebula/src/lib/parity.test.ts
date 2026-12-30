import { describe, expect, it } from 'vitest';
import { routeTree } from '@/routeTree.gen';
import { SUBJECTS } from './subjects';

/** Screens of one thing, reached from its sheet or from its list, not from a subject. */
const OF_ONE_THING = [
  '/items/$uuid',
  '/laws/$lawId',
  '/laws/$lawId/edit',
  '/missions/$missionId',
  '/npcs/$npcId',
  '/organisations/corporations/$corporationId',
  '/organisations/politics/$entityId',
  '/players/$playerId',
];

const plain = (path: string) => (path === '/' ? path : path.replace(/\/$/, ''));
const panel = (Object.values(routeTree.children ?? {}) as { options: { path?: string } }[]).map(
  (route) => plain(route.options.path ?? '/'),
);

describe('Nebula leads to the whole panel', () => {
  const offered = SUBJECTS.flatMap((s) => s.tools.flatMap((t) => (t.to ? [plain(t.to)] : [])));

  it('has every screen under a subject, or on the sheet of a thing', () => {
    // `/` is the map itself.
    const missing = panel.filter((p) => p !== '/' && ![...offered, ...OF_ONE_THING].includes(p));
    expect(panel.length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it('offers no screen the panel does not have', () => {
    expect([...offered, ...OF_ONE_THING].filter((p) => !panel.includes(p))).toEqual([]);
  });

  it('names each screen once', () => {
    const labels = SUBJECTS.flatMap((s) => s.tools.map((t) => t.label));
    expect(new Set(labels).size).toBe(labels.length);
  });
});
