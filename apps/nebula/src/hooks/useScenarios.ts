import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  zListScenariosResponse,
  type NewScenario,
  type Scenario,
} from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';

const PATH = '/api/events/scenarios';
const KEY = ['simulation', 'scenarios'];

/** The scenarios, shared by the whole staff. */
export const useScenarios = () =>
  useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Scenario[]> =>
      (await apiGet(PATH, zListScenariosResponse)).scenarios,
  });

/** Writes one, new without an id, or deletes it. */
export function useScenarioBook() {
  const client = useQueryClient();
  const onSettled = () => client.invalidateQueries({ queryKey: KEY });
  return {
    write: useMutation({
      mutationFn: ({ id, ...body }: NewScenario & { id: string | null }) =>
        id ? apiSend('PUT', `${PATH}/${id}`, { body }) : apiSend('POST', PATH, { body }),
      onSettled,
    }),
    remove: useMutation({
      mutationFn: (id: string) => apiSend('DELETE', `${PATH}/${id}`),
      onSettled,
    }),
  };
}
