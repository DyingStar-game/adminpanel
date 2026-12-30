import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zHolderGoods, type HolderType } from '@dyingstar-admin/contracts/inventory';
import { zPlayerMissions } from '@dyingstar-admin/contracts/mission';
import { zSearchProfilesResponse } from '@dyingstar-admin/contracts/social';
import { z } from 'zod';
import { apiGet, apiSend } from '@/lib/api';

const FOUND = 6;

/** Players and NPCs by name, wherever they are: those off the map too. */
export const usePeople = (name: string) =>
  useQuery({
    queryKey: ['social', 'people', name],
    queryFn: () =>
      apiGet(
        `/api/social/players?${new URLSearchParams({ search: name, limit: String(FOUND) })}`,
        zSearchProfilesResponse,
      ),
    enabled: name.length > 1,
    staleTime: 60_000,
  });

/** The last missions someone took. */
export const useMissionsOf = (id: string) =>
  useQuery({
    queryKey: ['mission', 'of', id],
    queryFn: () =>
      apiGet(`/api/mission/players/${encodeURIComponent(id)}/missions`, zPlayerMissions),
  });

/** What someone or something owns, wherever it is. */
export const useGoodsOf = (type: HolderType, id: string) =>
  useQuery({
    queryKey: ['inventory', type, id],
    queryFn: () => apiGet(`/api/inventory/holders/${type}/${encodeURIComponent(id)}`, zHolderGoods),
  });

const Told = z.object({ delivered: z.boolean() });

/** Says something to a player in game; tells whether they were there to read it. */
export function useMessagePlayer(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      apiSend('POST', `/api/social/players/${encodeURIComponent(id)}/message`, {
        body: { message },
        schema: Told,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['journal'] }),
  });
}
