import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zListVillageMachinesResponse } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';
import { useAccess } from './useAccess';

const KEY = ['nebula', 'machines'];

/** The machines of a village, or the one an object is; nothing without the simulator. */
export function useMachines(of: { village?: string; id?: string }) {
  const enabled = useAccess()({ service: 'universesimulator', permission: 'events.view' });
  const { data } = useQuery({
    queryKey: [...KEY, of.village, of.id],
    queryFn: () =>
      apiGet(`/api/events/machines?${new URLSearchParams(of)}`, zListVillageMachinesResponse),
    enabled,
    retry: false,
  });
  return data?.machines ?? [];
}

export function useBreakMachine() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiSend('POST', `/api/events/machines/${id}/break`),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
