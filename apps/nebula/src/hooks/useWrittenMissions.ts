import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zFundIssuerResponse,
  zGetIssuerPurseResponse,
  zListIssuersResponse,
  zListWrittenMissionsResponse,
  type NewFunding,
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

/** Who may offer one: the powers, the companies and the villages. */
export const useIssuers = () =>
  useQuery({
    queryKey: [...KEY, 'issuers'],
    queryFn: async () => (await apiGet(`${PATH}/issuers`, zListIssuersResponse)).issuers,
  });

const purseKey = (id?: string) => [...KEY, 'issuers', id];

/** What one of them has, and who may fund it. */
export const useIssuerPurse = (id: string | undefined) =>
  useQuery({
    queryKey: purseKey(id),
    queryFn: () => apiGet(`${PATH}/issuers/${id}`, zGetIssuerPurseResponse),
    enabled: !!id,
  });

export function useFunding(id: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: NewFunding) =>
      apiSend('POST', `${PATH}/issuers/${id}/funds`, { body, schema: zFundIssuerResponse }),
    onSettled: () => client.invalidateQueries({ queryKey: purseKey(id) }),
  });
}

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
