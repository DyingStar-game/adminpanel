import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { zGameMap } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet } from '@/lib/api';
import type { Body } from '~/lib/bodies';
import { useAccess } from './useAccess';

/** The game servers report themselves every twenty seconds. */
const EVERY_MS = 20_000;

/** The world as the game servers hold it; null without the simulator. */
export function useGameMap() {
  const enabled = useAccess()({ service: 'universesimulator', permission: 'simulation.view' });
  const { data } = useQuery({
    queryKey: ['simulation', 'game-map'],
    queryFn: () => apiGet('/api/simulation/game-map', zGameMap),
    enabled,
    refetchInterval: EVERY_MS,
    retry: false,
  });
  return (enabled && data) || null;
}

/** What of it is on a body: its caves, and the zones each server simulates there. */
export function useGameMapOf(body: Body | undefined) {
  const map = useGameMap();
  return useMemo(() => {
    const planet = body?.model;
    return {
      caves: map?.caves.filter((cave) => cave.planet === planet) ?? [],
      servers: (map?.servers ?? []).flatMap((server) => {
        const zones = server.zones.filter((zone) => zone.planet === planet);
        return zones.length ? [{ ...server, zones }] : [];
      }),
    };
  }, [map, body?.model]);
}
