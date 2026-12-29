import { useQueries } from '@tanstack/react-query';
import { latLonOf, SurroundingsSchema, type V } from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';
import { buildTown, type Town } from '~/village/town';
import { useAccess } from './useAccess';

/** As the game saves what stands there. */
const FRESH_MS = 60_000;
const REACH_METRES = 2_000;

/** A village close enough to be seen as it is. */
export interface Nearby {
  id: string;
  at: V;
}

const ready = (results: { data: Town | undefined }[]) =>
  results.flatMap(({ data }) => (data ? [data] : []));

/** The villages one stands over, as the game has them now; nothing until they are read. */
export function useTowns(bodyId: string | undefined, nearby: readonly Nearby[]): Town[] {
  const enabled = useAccess()({ service: 'persistence', permission: 'persistence.read' });
  return useQueries({
    queries: nearby.map(({ id, at }) => ({
      queryKey: ['nebula', 'town', bodyId, id],
      queryFn: async () => {
        const { lat, lon } = latLonOf(at);
        const place = `lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&radius=${REACH_METRES}`;
        const { items } = await apiGet(`/api/bodies/${bodyId}/around?${place}`, SurroundingsSchema);
        return buildTown(id, at, items);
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
