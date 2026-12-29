import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  directionOf,
  DustWallCalledSchema,
  WeatherSchema,
  type DustWall,
  type V,
  type Weather,
} from '@dyingstar-admin/schemas';
import { apiGet, apiSend } from '@/lib/api';
import { useAccess } from './useAccess';

/** The service moves its weather every 30 s. */
const FRESH_MS = 30_000;

/** The weather, with what the map needs ready. */
export interface Sky extends Weather {
  /** Seconds this computer's clock is behind the server's. */
  late: number;
  walls: (DustWall & { origin: V })[];
}

const key = (bodyId: string | undefined) => ['nebula', 'weather', bodyId];

/** The weather over a body; not asked for without a weather service. */
export function useWeather(bodyId: string | undefined, wanted = true) {
  const enabled = useAccess()({ service: 'weather', permission: 'persistence.read' });
  return useQuery({
    queryKey: key(bodyId),
    queryFn: async (): Promise<Sky> => {
      const weather = await apiGet(`/api/weather/${bodyId}`, WeatherSchema);
      return {
        ...weather,
        late: weather.at - Date.now() / 1000,
        walls: weather.walls.map((w) => ({ ...w, origin: directionOf(w.lat, w.lon) })),
      };
    },
    enabled: enabled && wanted && !!bodyId,
    staleTime: FRESH_MS,
    refetchInterval: FRESH_MS,
    retry: false,
  });
}

/** Calls a wall of dust on a village, and calls it off. */
export function useDustWalls(bodyId: string) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: key(bodyId) });
  return {
    call: useMutation({
      mutationFn: (village: string) =>
        apiSend('POST', `/api/weather/${bodyId}/dust-walls`, {
          body: { village },
          schema: DustWallCalledSchema,
        }),
      onSuccess,
    }),
    callOff: useMutation({
      mutationFn: (wall: string) => apiSend('DELETE', `/api/weather/${bodyId}/dust-walls/${wall}`),
      onSuccess,
    }),
  };
}
