import { createMiddleware } from 'hono/factory';
import { ErrorCode, JOURNAL_SECTION_IDS, SEEN_HEADER } from '@dyingstar-admin/schemas';
import type { Session, SessionContext } from '../auth/auth';
import type { Journal } from '../services/journal';
import { aboutWrite, changesSomething } from './audit';
import { ApiError } from './errors';

/**
 * Refuses a write on a thing someone else changed since its author looked at it (ADR 0037), for
 * every service alike: the journal knows who changed what. Only for who says what they had seen.
 */
export const refuseStale = (journal: Journal) =>
  createMiddleware<SessionContext>(async (c, next) => {
    const after = c.req.header(SEEN_HEADER);
    if (!after || !/^\d{1,18}$/.test(after) || !changesSomething(c)) return next();
    const about = await aboutWrite(c);
    if (!about?.target) return next();
    const session = c.var.session as Session | undefined;
    const [change] = await journal.since({
      after,
      user: session?.user.username ?? null,
      // Whatever it is, even in a section one does not read: what is said of it is little.
      sections: new Set(JOURNAL_SECTION_IDS),
      target: about.target,
      limit: 1,
    });
    if (change) {
      throw new ApiError(
        409,
        ErrorCode.changedMeanwhile,
        c.req.header('accept-language')?.startsWith('fr')
          ? 'Quelqu’un a changé cela depuis que vous l’avez ouvert. Regardez, puis recommencez.'
          : 'Someone else changed this since you opened it. Have a look, then try again.',
        { change: { ...change, reason: null } },
      );
    }
    return next();
  });
