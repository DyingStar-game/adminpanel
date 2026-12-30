import { appendFile, mkdir, readdir, readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import {
  JournalEntrySchema,
  type JournalEntry,
  type JournalPage,
  type JournalQuery,
  type JournalSection,
} from '@dyingstar-admin/schemas';

const PAGE = 50;
/** Without a folder: what is kept in memory. */
const IN_MEMORY = 2000;
/** A page reads at most this many days; the next one goes on from there. */
const DAYS_A_READ = 31;
const DAY_MS = 86_400_000;
/** Done one after the other within this delay, the same action is one line. */
const RUN_MS = 5 * 60_000;
const FILE = /^\d{4}-\d{2}-\d{2}\.jsonl$/;

export interface Journal {
  add: (entry: Omit<JournalEntry, 'id' | 'at' | 'count'>) => Promise<void>;
  read: (query: JournalQuery, sections: ReadonlySet<JournalSection>) => Promise<JournalPage>;
}

/** Whether `older` belongs to the line of `line`, done just after it. */
const sameRun = (line: JournalEntry, older: JournalEntry, last: string) =>
  line.action === older.action &&
  line.user === older.user &&
  line.reason === older.reason &&
  line.status < 400 === older.status < 400 &&
  Date.parse(last) - Date.parse(older.at) <= RUN_MS;

/**
 * What the staff changed, one file of JSON lines a day, the old ones deleted: the panel has no
 * database, and a line is only ever added. Without a folder it lasts as long as the process.
 */
export function createJournal({
  dir,
  days = 180,
  now = Date.now,
}: { dir?: string | undefined; days?: number; now?: () => number } = {}): Journal {
  let memory: JournalEntry[] = [];
  let sequence = 0;
  let cleaned = '';
  // One line after the other: two at once could mix in the file.
  let writing: Promise<void> = Promise.resolve();

  const files = async (folder: string) =>
    (await readdir(folder).catch(() => [])).filter((f) => FILE.test(f)).sort();

  async function clean(folder: string, today: string) {
    if (cleaned === today) return;
    cleaned = today;
    await mkdir(folder, { recursive: true });
    const oldest = new Date(now() - days * DAY_MS).toISOString().slice(0, 10);
    const old = (await files(folder)).filter((f) => f < oldest);
    await Promise.all(old.map((f) => unlink(join(folder, f))));
  }

  async function append(entry: JournalEntry) {
    if (!dir) {
      memory = [...memory.slice(1 - IN_MEMORY), entry];
      return;
    }
    const today = entry.at.slice(0, 10);
    await clean(dir, today);
    await appendFile(join(dir, `${today}.jsonl`), `${JSON.stringify(entry)}\n`);
  }

  /** The entries of a day, the newest first; a damaged line is left out. */
  async function day(folder: string, file: string): Promise<JournalEntry[]> {
    const text = await readFile(join(folder, file), 'utf8').catch(() => '');
    return text
      .split('\n')
      .flatMap((line) => {
        try {
          return [JournalEntrySchema.parse(JSON.parse(line))];
        } catch {
          return [];
        }
      })
      .reverse();
  }

  return {
    add(entry) {
      const at = new Date(now()).toISOString();
      const id = `${at}-${String(sequence++).padStart(6, '0')}`;
      writing = writing.then(() =>
        append({ ...entry, id, at, count: 1 }).catch((error: unknown) =>
          console.error('Journal not written', error),
        ),
      );
      return writing;
    },
    async read({ before, section, user, target }, sections) {
      await writing;
      const wanted = (entry: JournalEntry) =>
        (!before || entry.id < before) &&
        sections.has(entry.section) &&
        (!section || entry.section === section) &&
        (!user || entry.user === user) &&
        (!target || entry.target === target);
      const all = dir ? (await files(dir)).reverse() : ['memory'];
      const from = dir && before ? all.filter((f) => f.slice(0, 10) <= before.slice(0, 10)) : all;
      const read = from.slice(0, DAYS_A_READ);
      const entries: JournalEntry[] = [];
      let last: JournalEntry | null = null;
      for (const file of read) {
        const found = dir ? await day(dir, file) : [...memory].reverse();
        for (const entry of found) {
          if (!wanted(entry)) continue;
          const line = entries.at(-1);
          if (line && last && sameRun(line, entry, last.at)) line.count += 1;
          else if (entries.length === PAGE) {
            return { entries, next: last?.id ?? null, days: dir ? days : null };
          } else entries.push({ ...entry });
          last = entry;
        }
      }
      // Days left unread: go on from the last one read, even if nothing was found in it.
      const more = from.length > read.length ? (read.at(-1)?.slice(0, 10) ?? null) : null;
      return { entries, next: more, days: dir ? days : null };
    },
  };
}
