import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabase } from '../test/database';
import { migrate, type Database } from './database';
import { MIGRATIONS } from './migrations';
import { createSeal } from './seal';
import { databaseShelves, memoryShelves, type Shelves } from './shelf';

let db: Database;
let clock = Date.parse('2026-12-30T12:00:00Z');
beforeAll(async () => {
  db = await testDatabase();
});
afterAll(() => db.close());
beforeEach(() => db.query('DELETE FROM kept'));

interface Thing {
  n: number;
}
const pod = (secret = 'secret') => databaseShelves(db, createSeal(secret), () => clock);

describe.each<[string, () => Shelves]>([
  ['in memory', () => memoryShelves],
  ['in the database', () => pod()],
])('a shelf %s', (_, open) => {
  const shelf = () => open()<Thing>('thing', { ttlMs: 60_000 });

  it('keeps, replaces, and gives once when taken', async () => {
    const things = shelf();
    await things.set('a', { n: 1 });
    await things.set('a', { n: 2 });
    expect(await things.get('a')).toEqual({ n: 2 });
    expect(await things.take('a')).toEqual({ n: 2 });
    expect(await things.take('a')).toBeUndefined();
  });

  it('is changed, or taken away, from what is there', async () => {
    const things = shelf();
    await things.set('a', { n: 1 });
    expect(await things.update('a', async ({ n }) => ({ n: n + 1 }))).toEqual({ n: 2 });
    expect(await things.get('a')).toEqual({ n: 2 });
    expect(await things.update('a', async () => undefined)).toBeUndefined();
    expect(await things.get('a')).toBeUndefined();
    expect(await things.update('a', () => Promise.reject(new Error('not called')))).toBe(undefined);
  });
});

describe('the shelves of the database', () => {
  it('are shared by the pods, each kind apart', async () => {
    await pod()<Thing>('session', { ttlMs: 1000 }).set('a', { n: 1 });
    expect(await pod()<Thing>('session', { ttlMs: 1000 }).get('a')).toEqual({ n: 1 });
    expect(await pod()<Thing>('login', { ttlMs: 1000 }).get('a')).toBeUndefined();
  });

  it('change a thing one pod at a time', async () => {
    const things = () => pod()<Thing>('session', { ttlMs: 60_000 });
    await things().set('a', { n: 0 });
    await Promise.all(
      Array.from({ length: 8 }, () => things().update('a', async ({ n }) => ({ n: n + 1 }))),
    );
    expect(await things().get('a')).toEqual({ n: 8 });
  });

  it('show neither the key nor the value, and open with the same secret only', async () => {
    await pod()<Thing>('session', { ttlMs: 1000 }).set('my-session-id', { n: 424242 });
    const rows = JSON.stringify(await db.query('SELECT * FROM kept'));
    expect(rows).not.toContain('my-session-id');
    expect(rows).not.toContain('424242');
    const other = pod('other')<Thing>('session', { ttlMs: 1000 });
    expect(await other.get('my-session-id')).toBeUndefined();
  });

  it('forget in time, later when read and sliding', async () => {
    const still = pod()<Thing>('still', { ttlMs: 10 * 60_000 });
    const sliding = pod()<Thing>('sliding', { ttlMs: 10 * 60_000, sliding: true });
    await still.set('a', { n: 1 });
    await sliding.set('a', { n: 1 });
    clock += 8 * 60_000;
    await Promise.all([still.get('a'), sliding.get('a')]);
    clock += 8 * 60_000;
    expect(await still.get('a')).toBeUndefined();
    expect(await sliding.get('a')).toEqual({ n: 1 });
    // What is over is swept away by a later write.
    await pod()<Thing>('still', { ttlMs: 1000 }).set('b', { n: 1 });
    expect(await db.query('SELECT 1 FROM kept')).toHaveLength(2);
  });

  it('are migrated once, however many pods start', async () => {
    await Promise.all([migrate(db), migrate(db)]);
    expect(await db.query('SELECT name FROM schema_migrations')).toHaveLength(MIGRATIONS.length);
  });
});
