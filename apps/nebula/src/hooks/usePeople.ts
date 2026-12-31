import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zHolderGoods, type HolderType } from '@dyingstar-admin/contracts/inventory';
import { zPlayerMissions } from '@dyingstar-admin/contracts/mission';
import { zSearchProfilesResponse } from '@dyingstar-admin/contracts/social';
import {
  AnnouncementAudienceSchema,
  AnnouncementResultSchema,
  type AnnouncementArea,
} from '@dyingstar-admin/schemas';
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

/** How many players would hear an announcement now. */
export const useAudience = (area: AnnouncementArea | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ['social', 'audience', area],
    queryFn: () => {
      const query = area
        ? new URLSearchParams(
            Object.entries({ scene: area.scene, ...area.position, radiusM: area.radiusM }).map(
              ([name, value]) => [name, String(value)],
            ),
          )
        : '';
      return apiGet(`/api/social/announcements/audience?${query}`, AnnouncementAudienceSchema);
    },
    enabled,
    // They come and go.
    staleTime: 5_000,
    refetchInterval: 15_000,
    placeholderData: keepPreviousData,
  });

/** Says something to everybody in game, or to those of an area. */
export function useAnnounce() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { message: string; area?: AnnouncementArea | undefined }) =>
      apiSend('POST', '/api/social/announcements', { body, schema: AnnouncementResultSchema }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['journal'] }),
  });
}
