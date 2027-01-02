import { Hono, type Context } from 'hono';
import {
  zCancelEventPath,
  zChangeScenarioPath,
  zDeleteScenarioPath,
  zGetEventsQuery,
  zMovePlayer,
  zMovePlayerPath,
  zNewDustWall,
  zNewEvent,
  zBreakMachinePath,
  zFundIssuerPath,
  zListVillageMachinesQuery,
  zGetIssuerPursePath,
  zNewFunding,
  zNewRun,
  zNewScenario,
  zNewWrittenMission,
  zWithdrawWrittenMissionPath,
  zStopEventsPath,
} from '@dyingstar-admin/contracts/universesimulator';
import { requirePermission, type SessionContext } from '../auth/auth';
import type { UniversesimulatorClient } from '../clients/universesimulator';
import { fromQuery, validate } from '../lib/validate';

/**
 * The events of the villages and the scenarios made of them (ADR 0035): `universesimulator`'s, apart
 * from its other routes since the narration teams have them. It decides by role which kinds a person
 * may plan.
 */
export function eventsRoutes(simulation: UniversesimulatorClient) {
  const plan = requirePermission('events.plan');
  const token = (c: Context<SessionContext>) => c.var.session?.tokens.accessToken;
  return (
    new Hono<SessionContext>()
      .get('/', validate('query', fromQuery(zGetEventsQuery)), async (c) =>
        c.json(await simulation.events(token(c), c.req.valid('query'))),
      )
      .post('/', plan, validate('json', zNewEvent), async (c) =>
        c.json(await simulation.planEvent(token(c), c.req.valid('json')), 201),
      )
      .get('/machines', validate('query', zListVillageMachinesQuery), async (c) =>
        c.json(await simulation.machines(token(c), c.req.valid('query'))),
      )
      .post('/machines/:id/break', plan, validate('param', zBreakMachinePath), async (c) => {
        await simulation.breakMachine(token(c), c.req.valid('param').id);
        return c.body(null, 201);
      })
      .post(
        '/players/:id/move',
        requirePermission('simulation.manage'),
        validate('param', zMovePlayerPath),
        validate('json', zMovePlayer),
        async (c) => {
          await simulation.movePlayer(token(c), c.req.valid('param').id, c.req.valid('json'));
          return c.body(null, 202);
        },
      )
      .post('/dust-walls', plan, validate('json', zNewDustWall), async (c) => {
        await simulation.callDustWall(token(c), c.req.valid('json'));
        return c.body(null, 201);
      })
      .post('/runs', plan, validate('json', zNewRun), async (c) =>
        c.json(await simulation.playEvents(token(c), c.req.valid('json')), 201),
      )
      .delete('/runs/:id', plan, validate('param', zStopEventsPath), async (c) => {
        await simulation.stopEvents(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
      // Written by hand.
      .get('/missions', async (c) => c.json(await simulation.writtenMissions(token(c))))
      .post('/missions', plan, validate('json', zNewWrittenMission), async (c) => {
        await simulation.writeMission(token(c), c.req.valid('json'));
        return c.body(null, 201);
      })
      // Who may offer one and pays it, what they have, and money from their power when they lack some.
      .get('/missions/issuers', async (c) => c.json(await simulation.missionIssuers(token(c))))
      .get('/missions/issuers/:id', validate('param', zGetIssuerPursePath), async (c) =>
        c.json(await simulation.issuerPurse(token(c), c.req.valid('param').id)),
      )
      .post(
        '/missions/issuers/:id/funds',
        plan,
        validate('param', zFundIssuerPath),
        validate('json', zNewFunding),
        async (c) =>
          c.json(
            await simulation.fundIssuer(token(c), c.req.valid('param').id, c.req.valid('json')),
            201,
          ),
      )
      .delete('/missions/:id', plan, validate('param', zWithdrawWrittenMissionPath), async (c) => {
        await simulation.withdrawMission(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
      .get('/scenarios', async (c) => c.json(await simulation.scenarios(token(c))))
      .post('/scenarios', plan, validate('json', zNewScenario), async (c) =>
        c.json(await simulation.createScenario(token(c), c.req.valid('json')), 201),
      )
      .put(
        '/scenarios/:id',
        plan,
        validate('param', zChangeScenarioPath),
        validate('json', zNewScenario),
        async (c) =>
          c.json(
            await simulation.changeScenario(token(c), c.req.valid('param').id, c.req.valid('json')),
          ),
      )
      .delete('/scenarios/:id', plan, validate('param', zDeleteScenarioPath), async (c) => {
        await simulation.deleteScenario(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
      .delete('/:id', plan, validate('param', zCancelEventPath), async (c) => {
        await simulation.cancelEvent(token(c), c.req.valid('param').id);
        return c.body(null, 204);
      })
  );
}
