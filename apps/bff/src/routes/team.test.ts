import { afterAll, beforeAll, expect, it } from 'vitest';
import { SEEN_HEADER, type TeamLive } from '@dyingstar-admin/schemas';
import { socialIds } from '@dyingstar-admin/testing';
import { createJournal } from '../services/journal';
import { databaseJournalStore } from '../storage/journalStore';
import type { Database } from '../storage/database';
import { memoryTeamStore } from '../storage/teamStore';
import { fakeProvider, setup, signIn, tokens } from '../test/auth';
import { testDatabase } from '../test/database';

let db: Database;
beforeAll(async () => {
  db = await testDatabase();
});
afterAll(() => db.close());

const roles = {
  clientRoles: { 'dyingstar-admin': ['persistence:read'] },
  realmRoles: ['player', 'admin'],
};
const look = { bodyId: 'b', subject: 'npcs', lat: 1, lon: 2, metresPerPixel: 3, selection: null };

/** Ada and Bob on two pods, over the same journal and the same team. */
async function two() {
  const journal = createJournal({ store: databaseJournalStore(db) });
  const team = memoryTeamStore();
  const one = async (username: string) => {
    const user = { id: username, username, name: username.toUpperCase() };
    const ctx = setup(
      fakeProvider(() => tokens({ user, ...roles })),
      { journal, team },
    );
    const { cookie } = await signIn(ctx);
    return (method: string, path: string, body?: unknown, seen?: string) =>
      ctx.call(path, {
        method,
        cookie,
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
          ...(seen ? { [SEEN_HEADER]: seen } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
  };
  // One after the other: each brings its own server of the test services.
  const ada = await one('ada');
  const bob = await one('bob');
  const live = async (of: typeof ada, after: string | null, discreet = false) =>
    (await (await of('POST', '/api/team/live', { look, after, discreet })).json()) as TeamLive;
  return { ada, bob, live };
}
const REPUTATION = `/api/social/players/${socialIds.griefer}/reputation`;

it('tells who is there and what they changed; discreet, one is not told of', async () => {
  const { ada, bob, live } = await two();
  const start = await live(ada, null);
  expect(start).toMatchObject({ people: [], news: [] });
  expect((await live(bob, null)).people).toEqual([{ user: 'ada', name: 'ADA', look }]);
  expect((await bob('POST', REPUTATION, { delta: -5, reason: 'Rude' })).status).toBeLessThan(300);
  const after = await live(ada, start.last);
  expect(after.people).toHaveLength(1);
  expect(after.news).toMatchObject([{ user: 'bob', target: socialIds.griefer }]);
  // Not told twice, nor of what one did oneself.
  expect((await live(ada, after.last)).news).toEqual([]);
  expect((await live(bob, start.last)).news).toEqual([]);
  await live(bob, null, true);
  expect((await live(ada, null)).people).toEqual([]);
});

it('refuses to change what someone else changed since one looked at it', async () => {
  const { ada, bob, live } = await two();
  const { last: seen } = await live(ada, null);
  const change = { delta: -5, reason: 'Rude' };
  await bob('POST', REPUTATION, change, seen);
  const refused = await ada('POST', REPUTATION, change, seen);
  expect(refused.status).toBe(409);
  expect(await refused.json()).toMatchObject({
    error: 'CHANGED_MEANWHILE',
    details: { change: { user: 'bob', reason: null } },
  });
  // Bob goes on with his own change; Ada, once she has seen it; and who does not say.
  expect((await bob('POST', REPUTATION, change, seen)).status).toBeLessThan(300);
  const { last } = await live(ada, seen);
  expect((await ada('POST', REPUTATION, change, last)).status).toBeLessThan(300);
  expect((await ada('POST', REPUTATION, change)).status).toBeLessThan(300);
});

it('leaves notes on the map, and takes them back', async () => {
  const { ada, bob } = await two();
  const note = { bodyId: 'b', lat: 1, lon: 2, text: ' Look here ' };
  const made = await ada('POST', '/api/team/notes', note);
  expect(made.status).toBe(201);
  const { id } = (await made.json()) as { id: string };
  expect(await (await bob('GET', '/api/team/notes?body=b')).json()).toMatchObject({
    notes: [{ id, text: 'Look here', user: 'ada' }],
  });
  expect((await ada('DELETE', `/api/team/notes/${id}`)).status).toBe(204);
  expect((await ada('DELETE', `/api/team/notes/${id}`)).status).toBe(404);
  expect((await ada('POST', '/api/team/notes', { ...note, text: ' ' })).status).toBe(400);
});
