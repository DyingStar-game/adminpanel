import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { zGetPastResponse } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet } from '@/lib/api';
import type { Network } from '~/lib/marks';
import { frameOf, networkAt } from '~/lib/past';
import { useView } from '~/stores/view';

/** The past grows by one instant at a time, a quarter of an hour at the least. */
const FRESH_MS = 5 * 60_000;

/** The last `days`, for every village or one; nothing is asked without days. */
export function usePast(days: number | undefined, villageId?: string) {
  return useQuery({
    queryKey: ['simulation', 'past', days, villageId ?? null],
    queryFn: () =>
      apiGet(
        `/api/simulation/past?days=${days}${villageId ? `&village=${encodeURIComponent(villageId)}` : ''}`,
        zGetPastResponse,
      ),
    enabled: days !== undefined,
    staleTime: FRESH_MS,
    placeholderData: keepPreviousData,
  });
}

/** The network at the instant one went back to, and that instant; null when one did not. */
export function useNetworkThen(network: Network | undefined) {
  const moment = useView((s) => s.moment);
  const { data: past } = usePast(moment?.days);
  return useMemo(() => {
    if (!moment || !past || !network) return null;
    const frame = frameOf(past, moment);
    const time = past.times[frame];
    return time ? { time, network: networkAt(network, past, frame) } : null;
  }, [moment, past, network]);
}
