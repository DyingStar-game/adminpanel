import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabase } from '../test/database';
import type { Database } from './database';
import { databaseTeamStore, GONE_MS, memoryTeamStore, type TeamStore } from './teamStore';

let db: Database;
let clock = Date.parse('2026-12-30T12:00:00Z');
const now = () => clock;
beforeAll(async () => {
  db = await testDatabase();
});
afterAll(() => db.close());

const look = { bodyId: 'b', subject: 'npcs', lat: 1, lon: 2, metresPerPixel: 3, selection: null };
const ada = { user: 'ada', name: 'Ada' };

describe.each<[string, () => TeamStore]>([
  ['in memory', () => memoryTeamStore(now)],
  ['in the database', () => databaseTeamStore(db, now)],
])('the team %s', (_, open) => {
  it('knows who is there, until they leave or say nothing more', async () => {
    const team = open();
    await team.say({ ...ada, look });
    await team.say({ user: 'bob', name: null, look: null });
    expect(await team.others('bob')).toEqual([{ ...ada, look }]);
    await team.leave('ada');
    expect(await team.others('bob')).toEqual([]);
    clock += GONE_MS;
    expect(await team.others('ada')).toEqual([]);
  });

  it('keeps the notes of each body; one takes back only what one may', async () => {
    const team = open();
    const note = await team.write({ bodyId: 'b', lat: 1, lon: 2, text: 'Look here' }, ada);
    await team.write({ bodyId: 'other', lat: 1, lon: 2, text: 'Not here' }, ada);
    expect(await team.notes('b')).toEqual([note]);
    expect(await team.erase(note.id, 'bob')).toBe(false);
    expect(await team.erase(note.id, 'ada')).toBe(true);
    expect(await team.notes('b')).toEqual([]);
  });
});
