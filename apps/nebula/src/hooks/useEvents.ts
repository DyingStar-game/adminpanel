import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { zGetEventsResponse } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet } from '@/lib/api';
import type { Body } from '~/lib/bodies';
import { happenings, type Happening } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { clockOf } from '~/lib/sky';
import { useView } from '~/stores/view';
import { useAccess } from './useAccess';
import { useLayer } from './useLayer';
import { useWeather } from './useWeather';

/** Days foreseen: beyond, settings will have changed. */
export const FORESEEN_DAYS = 14;
const FRESH_MS = 60_000;

export interface Eventful {
  events: readonly Happening[];
  /** The moment they are told at, in seconds since 1970. */
  now: number;
  failed: boolean;
}

/** What the villages of a body live through; null when nobody looks, or in the past. */
export function useEvents(
  body: Body | undefined,
  bodies: readonly Body[],
  marks: readonly Mark[],
): Eventful | null {
  const allowed = useAccess()({ service: 'universesimulator', permission: 'simulation.view' });
  const shown = useLayer(['events']) !== null;
  const wanted = useView((s) => !s.moment && (shown || s.selection?.kind === 'village'));
  const { data, dataUpdatedAt, errorUpdatedAt, isError } = useQuery({
    queryKey: ['simulation', 'events', FORESEEN_DAYS],
    queryFn: () => apiGet(`/api/simulation/events?days=${FORESEEN_DAYS}`, zGetEventsResponse),
    enabled: allowed && wanted && !!body,
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS,
  });
  const { data: weather } = useWeather(body?.id, wanted);
  return useMemo(() => {
    if (!wanted || !body || !(data || isError)) return null;
    const now = (dataUpdatedAt || errorUpdatedAt) / 1000;
    const clock = clockOf(body, new Map(bodies.map((b) => [b.id, b])));
    return {
      events: happenings(data, weather?.walls ?? [], marks, clock, body.radius, now),
      now,
      failed: isError,
    };
  }, [wanted, body, bodies, marks, data, dataUpdatedAt, errorUpdatedAt, isError, weather]);
}
