import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JournalSection } from '@dyingstar-admin/schemas';
import type { Database } from '../storage/database';
import { databaseJournalStore, memoryJournalStore } from '../storage/journalStore';
import { testDatabase } from '../test/database';
import { createJournal } from './journal';

const all = new Set<JournalSection>(['social', 'npc']);
const line = (target: string, over = {}) => ({
  section: 'social' as const,
  user: 'ana',
  action: 'POST /players/:playerId/sanctions',
  target,
  name: null,
  reason: null,
  status: 200,
  ...over,
});

let db: Database;
let clock: number;
beforeAll(async () => {
  db = await testDatabase();
});
afterAll(() => db.close());
beforeEach(async () => {
  await db.query('DELETE FROM journal');
  clock = Date.parse('2026-12-30T12:00:00Z');
});
const later = (minutes: number) => (clock += minutes * 60_000);
/** A pod of the panel. */
const pod = () => createJournal({ store: databaseJournalStore(db), days: 10, now: () => clock });

describe.each([
  ['in memory', () => createJournal({ store: memoryJournalStore(), now: () => clock }), null],
  ['in the database', pod, 10],
])('the common journal %s', (_, open, days) => {
  it('says once what was done many times in a row, and how long it is kept', async () => {
    const journal = open();
    for (let i = 0; i < 40; i++) await journal.add(line(`p${i}`));
    later(10);
    await journal.add(line('last'));
    const page = await journal.read({}, all);
    expect(page.days).toBe(days);
    expect(page.entries.map((e) => [e.target, e.count])).toEqual([
      ['last', 1],
      ['p39', 40],
    ]);
  });

  it('gives every line once, page after page', async () => {
    const journal = open();
    for (let i = 0; i < 120; i++) {
      await journal.add(line(`p${i}`));
      later(6);
    }
    const seen: (string | null)[] = [];
    let before: string | undefined;
    do {
      const page = await journal.read({ before }, all);
      seen.push(...page.entries.map((e) => e.target));
      before = page.next ?? undefined;
    } while (before);
    expect(seen).toEqual(Array.from({ length: 120 }, (_, i) => `p${119 - i}`));
  });

  it('is filtered, and shows the sections one may read', async () => {
    const journal = open();
    await journal.add(line('a'));
    await journal.add(line('b', { section: 'npc', user: 'bob' }));
    const read = async (query: object, sections: ReadonlySet<JournalSection> = all) =>
      (await journal.read(query, sections)).entries.map((e) => e.target);
    expect(await read({})).toEqual(['b', 'a']);
    expect(await read({}, new Set(['social']))).toEqual(['a']);
    expect(await read({}, new Set())).toEqual([]);
    expect(await read({ section: 'npc' })).toEqual(['b']);
    expect(await read({ user: 'ana' })).toEqual(['a']);
    expect(await read({ target: 'b' })).toEqual(['b']);
  });
});

describe('the journal of the pods', () => {
  it('is one, and forgets the old days', async () => {
    await pod().add(line('old'));
    later(60 * 24 * 11);
    await pod().add(line('new'));
    expect((await pod().read({}, all)).entries.map((e) => e.target)).toEqual(['new']);
  });

  it('holds back no action when it cannot be written', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = { ...memoryJournalStore(), add: () => Promise.reject(new Error('down')) };
    await createJournal({ store }).add(line('a'));
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('reads a page fast among a hundred thousand lines', async () => {
    await db.query(
      `INSERT INTO journal (at, section, username, action, target, status)
       SELECT now(), 'social', 'u' || n % 40, 'POST /x', 't' || n, 200
       FROM generate_series(1, 100000) n`,
    );
    const start = performance.now();
    const page = await pod().read({ target: 't12' }, all);
    await pod().read({}, all);
    expect(page.entries).toHaveLength(1);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
