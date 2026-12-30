import { Hono } from 'hono';
import { z } from 'zod';
import {
  isSimulationMission,
  type MissionDetailAsServed,
  type MissionPage,
  zPanelMissionCatalogueQuery,
} from '@dyingstar-admin/contracts/mission';
import { ErrorCode } from '@dyingstar-admin/schemas';
import { requirePermission, type Session, type SessionContext } from '../auth/auth';
import type { InventoryClient } from '../clients/inventory';
import type { MissionClient } from '../clients/mission';
import { ApiError } from '../lib/errors';
import { fromQuery, validate } from '../lib/validate';
import { missionBalance } from '../services/missionBalance';
import { missionCataloguePage } from '../services/missionCatalogue';

const IdParams = z.object({ id: z.uuid() });
const PlayerMissionsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});
const BalanceQuery = z.object({ days: z.coerce.number().int().min(1).max(30).default(7) });
const SettleBody = z.object({ playerId: z.guid() }).strict();

/** A POI as `mission`'s objective kinds take it in their `params` (`{ kind: 'poi', poiId }`). */
const PoiRef = z.object({ kind: z.literal('poi'), poiId: z.uuid() });

/** The POIs a mission's objectives point at (`zone`, `source`…), each once. */
export function objectivePoiIds(detail: MissionDetailAsServed): string[] {
  const ids = detail.objectives.flatMap((objective) =>
    Object.values(objective.params ?? {}).flatMap((value) => {
      const ref = PoiRef.safeParse(value);
      return ref.success ? [ref.data.poiId] : [];
    }),
  );
  return [...new Set(ids)];
}

/**
 * `mission` (ADR 0024 step O): its catalogue and a mission's detail through its internal API as
 * `svc-admin`, for the capability role of its README, `mission:read` (ADR 0023 › Mission). A
 * mission's page also names its objectives' POIs, read from `inventory` for who holds
 * `inventory:read` (ADR 0026); when `inventory` does not answer, the page comes without them.
 * Cancelling a mission takes `mission:write` (ADR 0028), recorded where mounted.
 */
export function missionRoutes(mission: MissionClient, inventory?: InventoryClient) {
  return (
    new Hono<SessionContext>()
      .use(requirePermission('mission.read'))
      // A search in the titles and an order, which `mission` does not have, are the BFF's.
      .get('/missions', validate('query', fromQuery(zPanelMissionCatalogueQuery)), async (c) =>
        c.json(await missionCataloguePage(mission.catalogue, c.req.valid('query'))),
      )
      .get('/missions/:id', validate('param', IdParams), async (c) => {
        const detail = await mission.detail(c.req.valid('param').id);
        // Without authentication (tests) there is no session and every permission is held.
        const session = c.var.session as Session | undefined;
        const readsPlaces =
          inventory?.readsPois && (!session || session.permissions.includes('inventory.read'));
        const ids = objectivePoiIds(detail);
        if (!readsPlaces || ids.length === 0) return c.json<MissionPage>(detail);
        const places = await inventory.places(ids).catch((error: unknown) => {
          console.error(
            'Inventory, POIs of a mission:',
            error instanceof Error ? error.message : error,
          );
          return undefined;
        });
        return c.json<MissionPage>(places ? { ...detail, places } : detail);
      })
      .get(
        '/players/:id/missions',
        validate('param', IdParams),
        validate('query', PlayerMissionsQuery),
        async (c) => c.json(await mission.ofPlayer(c.req.valid('param').id, c.req.valid('query'))),
      )
      .get('/balance', validate('query', BalanceQuery), async (c) =>
        c.json(await missionBalance(mission, c.req.valid('query').days, new Date())),
      )
      .post(
        '/missions/:id/settle',
        requirePermission('mission.settle'),
        validate('param', IdParams),
        validate('json', SettleBody),
        async (c) => {
          const { settlements } = await mission.settle(
            c.req.valid('param').id,
            c.req.valid('json').playerId,
          );
          return c.json({ settled: settlements.every((s) => s.settled) });
        },
      )
      // A simulation mission would be published again: it is cancelled through its order
      // (`POST /api/simulation/orders/:id/cancel`), never here (ADR 0028).
      .post(
        '/missions/:id/cancel',
        requirePermission('mission.write'),
        validate('param', IdParams),
        async (c) => {
          const { id } = c.req.valid('param');
          const { mission: found } = await mission.detail(id);
          if (isSimulationMission(found)) {
            throw new ApiError(
              409,
              ErrorCode.simulationMission,
              'A mission of the simulation is cancelled through its supply order',
            );
          }
          return c.json(await mission.cancel(id));
        },
      )
  );
}
