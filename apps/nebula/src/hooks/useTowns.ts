import { useQueries, useQueryClient } from '@tanstack/react-query';
import type { VillageCrowd } from '@dyingstar-admin/contracts/universesimulator';
import { latLonOf, SurroundingsSchema, type Standing, type V } from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';
import { buildTown, type Town } from '~/village/town';
import { useAccess } from './useAccess';
import { crowdQuery } from './useVillageCrowd';

/** As the game saves what stands there. */
const FRESH_MS = 60_000;
export const REACH_METRES = { village: 2_000, field: 900, alone: 50 };
/** Of a mining field, its rocks; of a village, all the rest: a field at its doors is drawn once. */
const ofPlace = (field: boolean) => (item: Standing) => !!item.rock === field;

/** A village, or a field of rocks to mine, close enough to be seen as it is. */
export interface Nearby {
  id: string;
  at: V;
  field?: boolean;
  /** Something by itself, far from any village: only it is drawn. */
  alone?: boolean;
}

/** The village with the crowd the simulator states; who is lent to a talking NPC is the game's. */
const asTold = (id: string, items: readonly Standing[], told: VillageCrowd | undefined) =>
  items.map((item) => {
    if (!told || item.object_uuid !== id) return item;
    const { seed, size, shown, curfew, settled, shift } = told;
    const held = item.crowd?.held ?? [];
    return { ...item, crowd: { seed, size, shown, curfew, settled, shift, held } };
  });

const ready = (results: { data: Town | undefined }[]) =>
  results.flatMap(({ data }) => (data ? [data] : []));

/** The places one stands over, as the game has them now; nothing until they are read. */
export function useTowns(
  bodyId: string | undefined,
  nearby: readonly Nearby[],
  floor: number | null = null,
): Town[] {
  const access = useAccess();
  const enabled = access({ service: 'persistence', permission: 'persistence.read' });
  const simulation = access({ service: 'universesimulator', permission: 'simulation.view' });
  const queryClient = useQueryClient();
  return useQueries({
    queries: nearby.map(({ id, at, field = false, alone = false }) => ({
      queryKey: ['nebula', 'town', bodyId, id, floor],
      // The town stays on screen while another level of its mine is read.
      placeholderData: (before: Town | undefined) => before,
      queryFn: async () => {
        const { lat, lon } = latLonOf(at);
        const place = `lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&radius=${REACH_METRES[alone ? 'alone' : field ? 'field' : 'village']}`;
        const [{ items }, told] = await Promise.all([
          apiGet(`/api/bodies/${bodyId}/around?${place}`, SurroundingsSchema),
          // What the simulator tells the game, also of a village nobody ever came near.
          field || alone || !simulation
            ? undefined
            : queryClient.fetchQuery(crowdQuery(id)).catch(() => undefined),
        ]);
        return buildTown(
          id,
          at,
          asTold(id, items, told).filter(
            alone ? (item) => item.object_uuid === id : ofPlace(field),
          ),
          floor,
        );
      },
      enabled: enabled && !!bodyId,
      staleTime: FRESH_MS,
      refetchInterval: FRESH_MS,
      // Built once per answer: the same town is then the same object for the graphics card.
      structuralSharing: false,
    })),
    combine: ready,
  });
}
