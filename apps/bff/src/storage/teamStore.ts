import {
  LookSchema,
  type Colleague,
  type NewTeamNote,
  type TeamNote,
} from '@dyingstar-admin/schemas';
import type { Database } from './database';

export interface Person {
  user: string;
  name: string | null;
}

/** Who is there now, and the notes left on the map (ADR 0037). */
export interface TeamStore {
  say(person: Colleague): Promise<void>;
  leave(user: string): Promise<void>;
  /** The others seen lately, by name. */
  others(user: string): Promise<Colleague[]>;
  notes(bodyId: string): Promise<TeamNote[]>;
  write(note: NewTeamNote, by: Person): Promise<TeamNote>;
  /** Takes a note away: any, or only this person's; whether there was one. */
  erase(id: string, onlyOf?: string): Promise<boolean>;
}

/** Without news for this long, someone has left. */
export const GONE_MS = 30_000;
/** Of one body: beyond, the oldest are not shown. */
const NOTES_MAX = 200;

/** Without a database: as long as the process. */
export function memoryTeamStore(now: () => number = Date.now): TeamStore {
  const present = new Map<string, Colleague & { seen: number }>();
  let notes: TeamNote[] = [];
  let sequence = 0;
  return {
    say: async (person) => void present.set(person.user, { ...person, seen: now() }),
    leave: async (user) => void present.delete(user),
    others: async (user) =>
      [...present.values()]
        .filter((p) => p.user !== user && now() - p.seen < GONE_MS)
        .sort((a, b) => a.user.localeCompare(b.user))
        .map(({ user, name, look }) => ({ user, name, look })),
    notes: async (bodyId) => notes.filter((n) => n.bodyId === bodyId).slice(0, NOTES_MAX),
    async write(note, { user, name }) {
      const at = new Date(now()).toISOString();
      const written = { ...note, id: String(++sequence), user, name, at };
      notes = [written, ...notes];
      return written;
    },
    async erase(id, onlyOf) {
      const before = notes.length;
      notes = notes.filter((n) => n.id !== id || (onlyOf !== undefined && n.user !== onlyOf));
      return notes.length < before;
    },
  };
}

const NOTE = `id::text AS id, body_id AS "bodyId", lat, lon, text, username AS user, name, at`;
type NoteRow = Omit<TeamNote, 'at'> & { at: Date | string };
const toNote = (row: NoteRow): TeamNote => ({ ...row, at: new Date(row.at).toISOString() });

export const databaseTeamStore = (db: Database, now: () => number = Date.now): TeamStore => {
  const iso = (ms: number) => new Date(ms).toISOString();
  return {
    async say({ user, name, look }) {
      await db.query(
        `INSERT INTO presence (username, name, look, seen_at) VALUES ($1, $2, $3, $4::timestamptz)
         ON CONFLICT (username) DO UPDATE
         SET name = excluded.name, look = excluded.look, seen_at = excluded.seen_at`,
        [user, name, look && JSON.stringify(look), iso(now())],
      );
    },
    async leave(user) {
      await db.query('DELETE FROM presence WHERE username = $1', [user]);
    },
    async others(user) {
      const rows = await db.query<{ username: string; name: string | null; look: string | null }>(
        `SELECT username, name, look FROM presence
         WHERE username <> $1 AND seen_at > $2::timestamptz ORDER BY username`,
        [user, iso(now() - GONE_MS)],
      );
      return rows.map((row) => ({
        user: row.username,
        name: row.name,
        // Another version of the panel may have written it.
        look: row.look ? (LookSchema.safeParse(JSON.parse(row.look)).data ?? null) : null,
      }));
    },
    notes: async (bodyId) =>
      (
        await db.query<NoteRow>(
          `SELECT ${NOTE} FROM notes WHERE body_id = $1 ORDER BY notes.id DESC LIMIT ${NOTES_MAX}`,
          [bodyId],
        )
      ).map(toNote),
    async write({ bodyId, lat, lon, text }, { user, name }) {
      const [row] = await db.query<NoteRow>(
        `INSERT INTO notes (body_id, lat, lon, text, username, name, at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz) RETURNING ${NOTE}`,
        [bodyId, lat, lon, text, user, name, iso(now())],
      );
      return toNote(row as NoteRow);
    },
    async erase(id, onlyOf) {
      const rows = await db.query(
        `DELETE FROM notes WHERE id = $1::bigint AND ($2::text IS NULL OR username = $2::text)
         RETURNING id`,
        [id, onlyOf ?? null],
      );
      return rows.length > 0;
    },
  };
};
