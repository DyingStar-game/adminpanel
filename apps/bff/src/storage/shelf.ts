import { createHash } from 'node:crypto';
import { LRUCache } from 'lru-cache';
import type { Database, Queries } from './database';
import type { Seal } from './seal';

/** Things kept for a while, by key: sessions, sign-ins under way, what was read elsewhere. */
export interface Shelf<T> {
  get(key: string): Promise<T | undefined>;
  set(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  /** Gives it once: whoever asks next, on any pod, finds nothing. */
  take(key: string): Promise<T | undefined>;
  /**
   * Replaces it by what `change` makes of it, one caller at a time over all the pods; undefined
   * takes it away. `change` is not called when there is nothing.
   */
  update(key: string, change: (value: T) => Promise<T | undefined>): Promise<T | undefined>;
}

export interface ShelfOptions {
  ttlMs: number;
  /** Reading it starts its time again. */
  sliding?: boolean;
}

/** Opens the shelves of the panel, one for each kind of thing. */
export type Shelves = <T extends object>(kind: string, options: ShelfOptions) => Shelf<T>;

const MAX_IN_MEMORY = 5000;

/** Without a database (development, tests): lost with the process, and of this process only. */
export const memoryShelves: Shelves = <T extends object>(
  _kind: string,
  { ttlMs, sliding = false }: ShelfOptions,
) => {
  const values = new LRUCache<string, T>({
    max: MAX_IN_MEMORY,
    ttl: ttlMs,
    updateAgeOnGet: sliding,
  });
  const shelf: Shelf<T> = {
    get: async (key) => values.get(key),
    set: async (key, value) => void values.set(key, value),
    delete: async (key) => void values.delete(key),
    async take(key) {
      const value = values.get(key);
      values.delete(key);
      return value;
    },
    async update(key, change) {
      const value = values.get(key);
      if (!value) return undefined;
      const next = await change(value);
      // Taken away meanwhile (a sign-out): it does not come back.
      if (!values.has(key)) return undefined;
      if (next) values.set(key, next);
      else values.delete(key);
      return next;
    },
  };
  return shelf;
};

/** A sliding time is written again at most this often. */
const TOUCH_MS = 60_000;
const SWEEP_MS = 10 * 60_000;

/** Kept in the database, sealed; keys are hashed, so that it holds no usable session id. */
export function databaseShelves(db: Database, seal: Seal, now: () => number = Date.now): Shelves {
  let swept = 0;
  const sweep = async () => {
    if (now() - swept < SWEEP_MS) return;
    swept = now();
    await db.query('DELETE FROM kept WHERE expires_at < $1::timestamptz', [iso(swept)]);
  };
  const iso = (ms: number) => new Date(ms).toISOString();

  return <T extends object>(kind: string, { ttlMs, sliding = false }: ShelfOptions): Shelf<T> => {
    const hash = (key: string) => createHash('sha256').update(key).digest('base64url');
    const context = (id: string) => `${kind}:${id}`;
    const opened = (id: string, value: string | undefined) =>
      value === undefined ? undefined : (seal.open(value, context(id)) as T | undefined);
    const write = (on: Queries, id: string, value: T) =>
      on.query(
        `INSERT INTO kept (kind, key, value, expires_at) VALUES ($1, $2, $3, $4::timestamptz)
         ON CONFLICT (kind, key) DO UPDATE
         SET value = excluded.value, expires_at = excluded.expires_at`,
        [kind, id, seal.close(value, context(id)), iso(now() + ttlMs)],
      );
    const remove = (on: Queries, id: string) =>
      on.query('DELETE FROM kept WHERE kind = $1 AND key = $2', [kind, id]);

    return {
      async get(key) {
        const id = hash(key);
        const [row] = await db.query<{ value: string; expires_at: Date }>(
          `SELECT value, expires_at FROM kept
           WHERE kind = $1 AND key = $2 AND expires_at > $3::timestamptz`,
          [kind, id, iso(now())],
        );
        if (row && sliding && now() + ttlMs - new Date(row.expires_at).getTime() > TOUCH_MS) {
          await db.query(
            'UPDATE kept SET expires_at = $3::timestamptz WHERE kind = $1 AND key = $2',
            [kind, id, iso(now() + ttlMs)],
          );
        }
        return opened(id, row?.value);
      },
      async set(key, value) {
        await write(db, hash(key), value);
        await sweep();
      },
      async delete(key) {
        await remove(db, hash(key));
      },
      async take(key) {
        const id = hash(key);
        const [row] = await db.query<{ value: string }>(
          `DELETE FROM kept WHERE kind = $1 AND key = $2 AND expires_at > $3::timestamptz
           RETURNING value`,
          [kind, id, iso(now())],
        );
        return opened(id, row?.value);
      },
      async update(key, change) {
        const id = hash(key);
        return db.transaction(async (tx) => {
          const [row] = await tx.query<{ value: string }>(
            `SELECT value FROM kept
             WHERE kind = $1 AND key = $2 AND expires_at > $3::timestamptz FOR UPDATE`,
            [kind, id, iso(now())],
          );
          const value = opened(id, row?.value);
          if (!value) return undefined;
          const next = await change(value);
          if (!next) await remove(tx, id);
          else if (next !== value) await write(tx, id, next);
          return next;
        });
      },
    };
  };
}
