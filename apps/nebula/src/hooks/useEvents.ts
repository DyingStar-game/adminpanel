import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zGetEventsResponse,
  type NewEvent,
  type NewRun,
} from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';
import type { Body } from '~/lib/bodies';
import { happenings, type Ground, type Told } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { clockOf, type Clock } from '~/lib/sky';
import { useView } from '~/stores/view';
import { useAccess } from './useAccess';
import { useLayer } from './useLayer';
import { useWeather } from './useWeather';

/** Days foreseen: beyond, settings will have changed. */
export const FORESEEN_DAYS = 14;
const FRESH_MS = 60_000;
const KEY = ['simulation', 'events', FORESEEN_DAYS];

export interface Eventful extends Told {
  /** The moment they are told at, in seconds since 1970. */
  now: number;
  failed: boolean;
  /** The days of the body they are on. */
  clock: Clock;
}

/** A village as events are planned in it, from what was last told. */
export const groundOf = ({ events, now, clock }: Eventful, { id, at }: Mark): Ground => ({
  place: at,
  clock,
  events: events.filter((e) => e.villageId === id),
  now,
  until: now + FORESEEN_DAYS * 86_400,
});

/** What the villages of a body live through; null when nobody looks, or in the past. */
export function useEvents(
  body: Body | undefined,
  bodies: readonly Body[],
  marks: readonly Mark[],
): Eventful | null {
  const allowed = useAccess()({ service: 'universesimulator', permission: 'events.view' });
  const shown = useLayer(['events']) !== null;
  const wanted = useView((s) => !s.moment && (shown || s.selection?.kind === 'village'));
  const { data, dataUpdatedAt, errorUpdatedAt, isError } = useQuery({
    queryKey: KEY,
    queryFn: () => apiGet(`/api/events?days=${FORESEEN_DAYS}`, zGetEventsResponse),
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
      ...happenings(data, weather?.walls ?? [], marks, clock, body.radius, now),
      now,
      failed: isError,
      clock,
    };
  }, [wanted, body, bodies, marks, data, dataUpdatedAt, errorUpdatedAt, isError, weather]);
}

/** Plans an event or a whole scenario, or calls it off; which kinds is for the simulator to say. */
export function useEventPlans() {
  const client = useQueryClient();
  const onSettled = () => client.invalidateQueries({ queryKey: KEY });
  return {
    plan: useMutation({
      mutationFn: (body: NewEvent) => apiSend('POST', '/api/events', { body }),
      onSettled,
    }),
    callOff: useMutation({
      mutationFn: (id: string) => apiSend('DELETE', `/api/events/${id}`),
      onSettled,
    }),
    play: useMutation({
      mutationFn: (body: NewRun) => apiSend('POST', '/api/events/runs', { body }),
      onSettled,
    }),
    stop: useMutation({
      mutationFn: (run: string) => apiSend('DELETE', `/api/events/runs/${run}`),
      onSettled,
    }),
  };
}
