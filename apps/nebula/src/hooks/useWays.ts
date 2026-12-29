import { useQuery } from '@tanstack/react-query';
import { SimulationWaysResponseSchema } from '@dyingstar-admin/schemas';
import { apiGet } from '@/lib/api';
import type { Body } from '~/lib/bodies';

/** Roads change when the game publishes, routes when someone edits them: read again now and then. */
const FRESH_MS = 5 * 60_000;

/** The roads of the game the simulation's routes follow; null until, or when, they are not known. */
export function useWays(body: Body | undefined) {
  const query = new URLSearchParams(body && { ground: body.model, body: body.id }).toString();
  const { data } = useQuery({
    queryKey: ['simulation', 'ways', query],
    queryFn: () => apiGet(`/api/simulation/ways?${query}`, SimulationWaysResponseSchema),
    enabled: !!body,
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS,
    retry: false,
  });
  return data?.ways ?? null;
}
