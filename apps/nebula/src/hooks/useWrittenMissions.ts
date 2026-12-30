import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zListWrittenMissionsResponse,
  type NewWrittenMission,
} from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';

const PATH = '/api/events/missions';
const KEY = ['simulation', 'written-missions'];

/** The missions the staff wrote that are on offer, or being done. */
export const useWrittenMissions = () =>
  useQuery({
    queryKey: KEY,
    queryFn: async () => (await apiGet(PATH, zListWrittenMissionsResponse)).missions,
  });

export function useMissionDesk() {
  const client = useQueryClient();
  const onSettled = () => client.invalidateQueries({ queryKey: KEY });
  return {
    write: useMutation({
      mutationFn: (body: NewWrittenMission) => apiSend('POST', PATH, { body }),
      onSettled,
    }),
    withdraw: useMutation({
      mutationFn: (id: string) => apiSend('DELETE', `${PATH}/${id}`),
      onSettled,
    }),
  };
}
