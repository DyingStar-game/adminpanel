import { useMutation } from '@tanstack/react-query';
import { apiSend } from '@/lib/api';
import type { Placing } from '~/lib/placing';
import { useAccess } from './useAccess';

/** Sends a player or an NPC who is in the game where they are being placed. */
export function useMoveInGame(placing: Placing | undefined, planet: string) {
  const access = useAccess();
  const kind = placing?.of?.kind;
  const applies =
    access({ service: 'universesimulator', permission: 'simulation.manage' }) &&
    placing?.act === 'move' &&
    (kind === 'player' || kind === 'npc');
  const order = useMutation({
    mutationFn: ({ id, at }: { id: string; at: readonly [number, number, number] }) => {
      const [x, y, z] = at;
      return apiSend('POST', `/api/events/players/${id}/move`, { body: { planet, x, y, z } });
    },
  });
  return {
    /** Whoever it is also moves in the game, not only in what is saved. */
    applies,
    pending: order.isPending,
    send: async (id: string) => {
      if (applies && placing?.at) await order.mutateAsync({ id, at: placing.at });
    },
  };
}
