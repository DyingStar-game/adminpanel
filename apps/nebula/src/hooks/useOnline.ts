import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { OnlinePlayersSchema } from '@dyingstar-admin/schemas';
import { useLiveInterval } from '@/hooks/useLive';
import { apiGet } from '@/lib/api';
import type { PlayerStates } from '~/lib/marks';
import { useAccess } from './useAccess';

/** Who is in game now, in one read whatever their number; undefined while it is not known. */
export function useOnline(): PlayerStates | undefined {
  const access = useAccess();
  const enabled = access({ service: 'social-management', permission: 'persistence.read' });
  const refetchInterval = useLiveInterval('list', enabled);
  const { data } = useQuery({
    queryKey: ['nebula', 'online'],
    queryFn: () => apiGet('/api/players/online', OnlinePlayersSchema),
    enabled,
    refetchInterval,
  });
  return useMemo(() => data && new Map(data.players.map((p) => [p.playerId, p.status])), [data]);
}
