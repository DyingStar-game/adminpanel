import { Hono } from 'hono';
import {
  zCancelEventPath,
  zGetEventsQuery,
  zNewEvent,
} from '@dyingstar-admin/contracts/universesimulator';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { UniversesimulatorClient } from '../clients/universesimulator';
import { fromQuery, validate } from '../lib/validate';

/**
 * The events of the villages (ADR 0035): `universesimulator`'s, apart from its other routes since
 * the narration teams have them. It decides by role which kinds a person may plan.
 */
export function eventsRoutes(simulation: UniversesimulatorClient) {
  const plan = requirePermission('events.plan');
  return new Hono<SessionContext>()
    .get('/', validate('query', fromQuery(zGetEventsQuery)), async (c) =>
      c.json(await simulation.events(c.var.session?.tokens.accessToken, c.req.valid('query'))),
    )
    .post('/', plan, validate('json', zNewEvent), async (c) =>
      c.json(
        await simulation.planEvent(c.var.session?.tokens.accessToken, c.req.valid('json')),
        201,
      ),
    )
    .delete('/:id', plan, validate('param', zCancelEventPath), async (c) => {
      await simulation.cancelEvent(c.var.session?.tokens.accessToken, c.req.valid('param').id);
      return c.body(null, 204);
    });
}
