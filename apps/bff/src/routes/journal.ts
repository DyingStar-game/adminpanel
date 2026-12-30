import { Hono } from 'hono';
import {
  JOURNAL_SECTIONS,
  JOURNAL_SECTION_IDS,
  JournalQuerySchema,
  type JournalPage,
} from '@dyingstar-admin/schemas';
import type { Session, SessionContext } from '../auth/auth';
import { validate } from '../lib/validate';
import type { Journal } from '../services/journal';

/** The common journal: each account reads the sections it may read. */
export const journalRoutes = (journal: Journal) =>
  new Hono<SessionContext>().get('/', validate('query', JournalQuerySchema), async (c) => {
    const session = c.var.session as Session | undefined;
    const mine = JOURNAL_SECTION_IDS.filter(
      (section) => !session || session.permissions.includes(JOURNAL_SECTIONS[section]),
    );
    return c.json<JournalPage>(await journal.read(c.req.valid('query'), new Set(mine)));
  });
