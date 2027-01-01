import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zVillageCrowd } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';
import { useAccess } from './useAccess';

const path = (village: string) => `/api/simulation/villages/${encodeURIComponent(village)}`;

/** The crowd of a village as the simulator tells it to the game. */
export const crowdQuery = (village: string) => ({
  queryKey: ['simulation', 'crowd', village],
  queryFn: () => apiGet(`${path(village)}/crowd`, zVillageCrowd),
  retry: false,
});

export function useVillageCrowd(village: string) {
  const enabled = useAccess()({ service: 'universesimulator', permission: 'simulation.view' });
  return useQuery({ ...crowdQuery(village), enabled }).data;
}

/** Gives a village that many inhabitants; what it has lived is kept. */
export function useSetPopulation(village: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (population: number) => apiSend('PUT', path(village), { body: { population } }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
