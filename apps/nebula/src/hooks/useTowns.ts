import { useQueries } from '@tanstack/react-query';
import { latLonOf, SurroundingsSchema, type Standing, type V } from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';
import { buildTown, type Town } from '~/village/town';
import { useAccess } from './useAccess';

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

const ready = (results: { data: Town | undefined }[]) =>
  results.flatMap(({ data }) => (data ? [data] : []));

/** The places one stands over, as the game has them now; nothing until they are read. */
export function useTowns(
  bodyId: string | undefined,
  nearby: readonly Nearby[],
  floor: number | null = null,
): Town[] {
  const enabled = useAccess()({ service: 'persistence', permission: 'persistence.read' });
  return useQueries({
    queries: nearby.map(({ id, at, field = false, alone = false }) => ({
      queryKey: ['nebula', 'town', bodyId, id, floor],
      // The town stays on screen while another level of its mine is read.
      placeholderData: (before: Town | undefined) => before,
      queryFn: async () => {
        const { lat, lon } = latLonOf(at);
        const place = `lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&radius=${REACH_METRES[alone ? 'alone' : field ? 'field' : 'village']}`;
        const { items } = await apiGet(`/api/bodies/${bodyId}/around?${place}`, SurroundingsSchema);
        return buildTown(
          id,
          at,
          items.filter(alone ? (item) => item.object_uuid === id : ofPlace(field)),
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
