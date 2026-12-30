import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zPutPostHolderResponse, zVillageLife } from '@dyingstar-admin/contracts/universesimulator';
import { apiGet, apiSend } from '@/lib/api';

/** The population lives by the hour: a minute late is nothing. */
const EVERY_MINUTE = 60_000;

/** Who lives in a village, who holds its posts, and who came and went. */
export const useVillageLife = (village: string) =>
  useQuery({
    queryKey: ['simulation', 'life', village],
    queryFn: () =>
      apiGet(`/api/simulation/villages/${encodeURIComponent(village)}/life`, zVillageLife),
    refetchInterval: EVERY_MINUTE,
  });

/** Gives a post of a village to someone, or to nobody. */
export function useNamePost(village: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ post, notableId }: { post: string; notableId: string | null }) =>
      apiSend(
        'PUT',
        `/api/simulation/villages/${encodeURIComponent(village)}/posts/${encodeURIComponent(post)}`,
        { body: { notableId }, schema: zPutPostHolderResponse },
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: ['simulation', 'life', village] }),
  });
}
