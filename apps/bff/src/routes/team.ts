import { Hono } from 'hono';
import { z } from 'zod';
import {
  NewTeamNoteSchema,
  Permission,
  TeamLiveRequestSchema,
  type TeamLive,
  type TeamNote,
} from '@dyingstar-admin/schemas';
import type { Session, SessionContext } from '../auth/auth';
import { notFound } from '../lib/errors';
import { validate } from '../lib/validate';
import type { Journal } from '../services/journal';
import type { Person, TeamStore } from '../storage/teamStore';
import { sectionsOf } from './journal';

const NEWS_MAX = 20;

/** Without authentication there is one person: whoever runs the panel. */
const personOf = (session: Session | undefined): Person => ({
  user: session?.user.username ?? 'local',
  name: session?.user.name ?? null,
});

/** Working together (ADR 0037): who looks at what, what they changed, the notes they left. */
export const teamRoutes = (team: TeamStore, journal: Journal) =>
  new Hono<SessionContext>()
    .post('/live', validate('json', TeamLiveRequestSchema), async (c) => {
      const session = c.var.session as Session | undefined;
      const { discreet, look, after } = c.req.valid('json');
      const me = personOf(session);
      await (discreet ? team.leave(me.user) : team.say({ ...me, look }));
      const user = session?.user.username ?? null;
      // Read first: what comes meanwhile is then told next time rather than never.
      const last = await journal.last();
      const [people, news] = await Promise.all([
        team.others(me.user),
        after === null || after === last
          ? []
          : journal.since({ after, user, sections: sectionsOf(session), limit: NEWS_MAX }),
      ]);
      return c.json<TeamLive>({ people, news, last });
    })
    .get('/notes', validate('query', z.object({ body: z.string().max(100) })), async (c) =>
      c.json<{ notes: TeamNote[] }>({ notes: await team.notes(c.req.valid('query').body) }),
    )
    .post('/notes', validate('json', NewTeamNoteSchema), async (c) =>
      c.json<TeamNote>(
        await team.write(c.req.valid('json'), personOf(c.var.session as Session | undefined)),
        201,
      ),
    )
    .delete(
      '/notes/:id',
      validate('param', z.object({ id: z.string().regex(/^\d{1,18}$/) })),
      async (c) => {
        const session = c.var.session as Session | undefined;
        // One takes back one's own; who may delete things of the game, any.
        const any = !session || session.permissions.includes(Permission.persistenceDelete);
        const { id } = c.req.valid('param');
        if (!(await team.erase(id, any ? undefined : session.user.username))) {
          throw notFound('No such note of yours');
        }
        return c.body(null, 204);
      },
    );
