import type { JournalEntry, JournalQuery, JournalSection } from '@dyingstar-admin/schemas';
import type { Database } from './database';

export type JournalLine = Omit<JournalEntry, 'id' | 'count'>;
export type StoredLine = JournalLine & { id: string };

export type JournalSearch = JournalQuery & {
  sections: JournalSection[];
  /** Only what came after this one. */
  after?: string | undefined;
  /** What this person did is left out, and what was refused. */
  doneByOthersThan?: string | null | undefined;
};

export interface JournalStore {
  /** Outlives the panel. */
  lasting: boolean;
  add(line: JournalLine): Promise<void>;
  /** The lines asked for, the newest first. */
  find(search: JournalSearch, limit: number): Promise<StoredLine[]>;
  forget(before: Date): Promise<void>;
}

const IN_MEMORY = 2000;

/** Without a database: the last lines, as long as the process. */
export function memoryJournalStore(): JournalStore {
  let lines: StoredLine[] = [];
  let sequence = 0;
  return {
    lasting: false,
    async add(line) {
      lines = [{ ...line, id: String(++sequence) }, ...lines.slice(0, IN_MEMORY - 1)];
    },
    find: async ({ before, after, sections, section, user, target, doneByOthersThan }, limit) =>
      lines
        .filter(
          (l) =>
            (!before || Number(l.id) < Number(before)) &&
            (!after || Number(l.id) > Number(after)) &&
            (doneByOthersThan === undefined || (l.user !== doneByOthersThan && l.status < 400)) &&
            sections.includes(l.section) &&
            (!section || l.section === section) &&
            (!user || l.user === user) &&
            (!target || l.target === target),
        )
        .slice(0, limit),
    async forget(before) {
      lines = lines.filter((l) => Date.parse(l.at) >= before.getTime());
    },
  };
}

type Row = Omit<StoredLine, 'at' | 'user'> & { at: Date | string; username: string | null };

export const databaseJournalStore = (db: Database): JournalStore => ({
  lasting: true,
  async add({ at, section, user, action, target, name, reason, status }) {
    await db.query(
      `INSERT INTO journal (at, section, username, action, target, name, reason, status)
       VALUES ($1::timestamptz, $2, $3, $4, $5, $6, $7, $8)`,
      [at, section, user, action, target, name, reason, status],
    );
  },
  async find({ before, after, sections, section, user, target, doneByOthersThan }, limit) {
    const params: unknown[] = [];
    const given = (value: unknown) => `$${params.push(value)}`;
    const where = [
      // One by one rather than an array: the same with every driver.
      `section IN (${sections.map(given).join(', ') || 'NULL'})`,
      ...(section ? [`section = ${given(section)}`] : []),
      ...(before ? [`id < ${given(before)}::bigint`] : []),
      ...(after ? [`id > ${given(after)}::bigint`] : []),
      ...(doneByOthersThan === undefined
        ? []
        : [`username IS DISTINCT FROM ${given(doneByOthersThan)}::text`, 'status < 400']),
      ...(user ? [`username = ${given(user)}`] : []),
      ...(target ? [`target = ${given(target)}`] : []),
    ];
    const rows = await db.query<Row>(
      `SELECT id::text AS id, at, section, username, action, target, name, reason, status
       FROM journal WHERE ${where.join(' AND ')}
       ORDER BY journal.id DESC LIMIT ${given(limit)}::int`,
      params,
    );
    return rows.map(({ username, at, ...row }) => ({
      ...row,
      at: new Date(at).toISOString(),
      user: username,
    }));
  },
  async forget(before) {
    await db.query('DELETE FROM journal WHERE at < $1::timestamptz', [before.toISOString()]);
  },
});
