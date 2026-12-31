import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zForecastVillageResponse,
  type PanelForecast,
  type PanelVillageSettings,
} from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';
import type { Trial } from '~/lib/forecast';

/** Milliseconds a slider rests before the simulator is asked again. */
const REST_MS = 200;

const path = (villageId: string) => `/api/simulation/villages/${encodeURIComponent(villageId)}`;

/** The village over the days to come; the last curves stay while new ones are worked out. */
export function useForecast(villageId: string, days: number, trial: Trial) {
  const asked = JSON.stringify({ days, ...trial } satisfies PanelForecast);
  const [rested, setRested] = useState(asked);
  useEffect(() => {
    const timer = setTimeout(() => setRested(asked), REST_MS);
    return () => clearTimeout(timer);
  }, [asked]);
  return useQuery({
    queryKey: ['simulation', 'forecast', villageId, rested],
    queryFn: () =>
      apiGet(
        `${path(villageId)}/forecast?try=${encodeURIComponent(rested)}`,
        zForecastVillageResponse,
      ),
    placeholderData: keepPreviousData,
  });
}

/** Saves settings for one village: its people live by them from the next hour. */
export function useSaveVillageSettings(villageId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PanelVillageSettings) =>
      apiSend('PUT', `${path(villageId)}/settings`, { body }),
    // Some may have been saved before one was refused: read again either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['simulation'] }),
  });
}
