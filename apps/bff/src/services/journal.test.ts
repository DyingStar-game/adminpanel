import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { JournalSection } from '@dyingstar-admin/schemas';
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

let dir: string;
let clock: number;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'journal-'));
  clock = Date.parse('2026-12-30T12:00:00Z');
});
afterEach(() => rm(dir, { recursive: true }));
const open = () => createJournal({ dir, days: 10, now: () => clock });
const later = (minutes: number) => (clock += minutes * 60_000);

describe('the common journal', () => {
  it('outlives the panel, the newest first, for who may read it', async () => {
    const journal = open();
    await journal.add(line('a'));
    later(60 * 24);
    await journal.add(line('b', { section: 'npc', action: 'POST /npcs/:id/kick' }));
    const read = async (sections: ReadonlySet<JournalSection>) =>
      (await open().read({}, sections)).entries.map((e) => e.target);
    expect(await read(all)).toEqual(['b', 'a']);
    expect(await read(new Set(['social']))).toEqual(['a']);
    expect((await open().read({ target: 'b' }, all)).entries).toHaveLength(1);
  });

  it('says once what was done many times in a row', async () => {
    const journal = open();
    for (let i = 0; i < 40; i++) await journal.add(line(`p${i}`));
    later(10);
    await journal.add(line('last'));
    const { entries } = await journal.read({}, all);
    expect(entries.map((e) => [e.target, e.count])).toEqual([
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

  it('deletes the old days only, and leaves a damaged line out', async () => {
    await writeFile(join(dir, '2026-12-01.jsonl'), '');
    await writeFile(join(dir, '2026-12-29.jsonl'), '{broken\n');
    await writeFile(join(dir, 'notes.txt'), '');
    const journal = open();
    await journal.add(line('a'));
    expect((await readdir(dir)).sort()).toEqual([
      '2026-12-29.jsonl',
      '2026-12-30.jsonl',
      'notes.txt',
    ]);
    expect((await journal.read({}, all)).entries).toHaveLength(1);
  });

  it('works without a disk, and says so', async () => {
    const journal = createJournal();
    await journal.add(line('a'));
    expect(await journal.read({}, all)).toMatchObject({ entries: [{ target: 'a' }], days: null });
  });
});
