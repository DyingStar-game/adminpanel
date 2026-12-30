import { expect, it } from 'vitest';
import type { JournalEntry } from '@dyingstar-admin/schemas';
import { useInProcessBff } from '@/test/bff';
import { ACTION_NAMES, actionKey, subjectOfEntry } from './journal';

const ONLY_ASKS = /\/(check|exists|preview|review|test|forecast)$/;

const entry = (over: Partial<JournalEntry>): JournalEntry => ({
  id: '1',
  at: '2026-12-30T00:00:00.000Z',
  section: 'social',
  user: 'ana',
  action: 'POST /players/:playerId/sanctions',
  target: 'p1',
  name: null,
  reason: null,
  status: 200,
  count: 1,
  ...over,
});

it('has words for every change the server can make, and for no other', () => {
  const { routes } = useInProcessBff();
  const changes = routes
    .filter((r) => !['GET', 'ALL'].includes(r.method) && !ONLY_ASKS.test(r.path))
    .map((r) => {
      const [, section, rest] = /^\/api\/([^/]+)(.*)$/.exec(r.path) ?? [];
      return `${section} ${r.method} ${rest || '/'}`;
    });
  // The weather is not among the mocks.
  const known = Object.keys(ACTION_NAMES).filter((a) => !a.startsWith('weather '));
  expect([...new Set(changes)].sort()).toEqual(known.sort());
});

it('leads to the sheet of what was changed, when there is one', () => {
  expect(actionKey(entry({}))).toBe('journal.actions.sanction');
  expect(actionKey(entry({ action: 'POST /unknown' }))).toBeNull();
  expect(subjectOfEntry(entry({}))).toEqual({ kind: 'player', id: 'p1' });
  expect(subjectOfEntry(entry({ section: 'events', action: 'POST /' }))).toEqual({
    kind: 'village',
    id: 'p1',
  });
  expect(subjectOfEntry(entry({ section: 'law', action: 'PATCH /laws/:id' }))).toEqual({
    kind: 'law',
    id: 'p1',
  });
  const revoke = { section: 'law', action: 'POST /authorizations/:id/revoke' } as const;
  expect(subjectOfEntry(entry(revoke))).toBeNull();
  expect(subjectOfEntry(entry({ target: null }))).toBeNull();
});
