import { useQuery } from '@tanstack/react-query';
import { zGetRoadsResponse } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet } from '@/lib/api';

/** Roads change when the game publishes, routes when someone edits them: read again now and then. */
const FRESH_MS = 5 * 60_000;

/** The roads of the game the simulation's routes follow; null until, or when, they are not known. */
export function useRoads(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['simulation', 'roads'],
    queryFn: () => apiGet('/api/simulation/roads', zGetRoadsResponse),
    enabled,
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS,
    retry: false,
  });
  return (enabled && data?.ways) || null;
}
