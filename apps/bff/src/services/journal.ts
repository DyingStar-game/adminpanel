import {
  JOURNAL_SECTION_IDS,
  type JournalEntry,
  type JournalPage,
  type JournalQuery,
  type JournalSection,
} from '@dyingstar-admin/schemas';
import { memoryJournalStore, type JournalStore, type StoredLine } from '../storage/journalStore';

const PAGE = 50;
/** Read at once, and at most so many times for a page: the next one goes on from there. */
const BATCH = 500;
const READS_A_PAGE = 10;
const DAY_MS = 86_400_000;
/** Done one after the other within this delay, the same action is one line. */
const RUN_MS = 5 * 60_000;

export interface Journal {
  /** Never fails: an action is not refused because it could not be written down. */
  add: (entry: Omit<JournalEntry, 'id' | 'at' | 'count'>) => Promise<void>;
  /** What others did since `after`, the newest first; to `target` only when given. */
  since: (search: {
    after: string;
    user: string | null;
    sections: ReadonlySet<JournalSection>;
    target?: string;
    limit: number;
  }) => Promise<JournalEntry[]>;
  /** The id of the last line of all; `0` when there is none. */
  last: () => Promise<string>;
  read: (query: JournalQuery, sections: ReadonlySet<JournalSection>) => Promise<JournalPage>;
}

/** Whether `older` belongs to the line of `line`, done just after it. */
const sameRun = (line: JournalEntry, older: StoredLine, last: string) =>
  line.action === older.action &&
  line.user === older.user &&
  line.reason === older.reason &&
  line.status < 400 === older.status < 400 &&
  Date.parse(last) - Date.parse(older.at) <= RUN_MS;

/** What the staff changed, whichever pod they went through (ADR 0036). */
export function createJournal({
  store = memoryJournalStore(),
  days = 180,
  now = Date.now,
}: { store?: JournalStore; days?: number; now?: () => number } = {}): Journal {
  let cleaned = '';

  async function clean(today: string) {
    if (cleaned === today) return;
    cleaned = today;
    await store.forget(new Date(now() - days * DAY_MS));
  }

  return {
    async add(entry) {
      const at = new Date(now()).toISOString();
      try {
        await store.add({ ...entry, at });
        await clean(at.slice(0, 10));
      } catch (error) {
        // The record on stdout (`auditWrites`) still has it.
        console.error('Journal not written', error);
      }
    },
    async since({ after, user, sections, target, limit }) {
      const lines = await store.find(
        { after, target, doneByOthersThan: user, sections: [...sections] },
        limit,
      );
      return lines.map((line) => ({ ...line, count: 1 }));
    },
    async last() {
      const [line] = await store.find({ sections: [...JOURNAL_SECTION_IDS] }, 1);
      return line?.id ?? '0';
    },
    async read(query, sections) {
      const kept = store.lasting ? days : null;
      const entries: JournalEntry[] = [];
      let last: StoredLine | null = null;
      for (let reads = 0; reads < READS_A_PAGE; reads++) {
        const lines: StoredLine[] = await store.find(
          { ...query, before: last?.id ?? query.before, sections: [...sections] },
          BATCH,
        );
        for (const found of lines) {
          const line = entries.at(-1);
          if (line && last && sameRun(line, found, last.at)) line.count += 1;
          else if (entries.length === PAGE) {
            return { entries, next: last?.id ?? null, days: kept };
          } else entries.push({ ...found, count: 1 });
          last = found;
        }
        if (lines.length < BATCH) return { entries, next: null, days: kept };
      }
      return { entries, next: last?.id ?? null, days: kept };
    },
  };
}
