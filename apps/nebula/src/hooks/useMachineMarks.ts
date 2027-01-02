import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { AncestorsResponseSchema, normalize, type Item } from '@dyingstar-admin/schemas';
import { fetchItem, queryKeys } from '@/hooks/queries';
import { apiGet } from '@/lib/api';
import { useNebulaText } from '~/i18n';
import { machineName } from '~/lib/machines';
import type { Mark } from '~/lib/marks';
import { useMachines } from './useMachines';
import { placeThrough } from './usePicked';

/**
 * The machines of the villages one stands over, each where it is, inside its building if it is in
 * one: its place is read from the game's save through all that holds it (`usePicked`).
 */
export function useMachineMarks(bodyId: string | undefined, villages: readonly string[]): Mark[] {
  const { n } = useNebulaText();
  const all = useMachines({});
  const near = useMemo(() => all.filter((m) => villages.includes(m.villageId)), [all, villages]);
  const items = useQueries({
    queries: near.map(({ id }) => ({
      queryKey: queryKeys.item(id),
      queryFn: () => fetchItem(id),
    })),
  });
  const chains = useQueries({
    queries: near.map(({ id }) => ({
      queryKey: queryKeys.ancestors(id),
      queryFn: () =>
        apiGet(`/api/items/${encodeURIComponent(id)}/ancestors`, AncestorsResponseSchema),
    })),
  });
  // A new list only when something was read: the map is drawn again for it.
  const read = [...items, ...chains].map((q) => q.dataUpdatedAt).join();
  return useMemo(
    () =>
      near.flatMap((machine, i): Mark[] => {
        const item: Item | null | undefined = items[i]?.data;
        const chain = chains[i]?.data;
        const body = chain?.ancestors.findIndex((a) => a.object_uuid === bodyId) ?? -1;
        if (!item || !chain || body < 0) return [];
        const at = normalize(placeThrough(item, chain.ancestors.slice(body + 1)));
        if (!at) return [];
        return [
          {
            id: machine.id,
            kind: 'object',
            objectType: item.object_type,
            name: machineName(n, machine.kind),
            at,
            machine: { broken: machine.broken },
          },
        ];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `items` and `chains` are told by `read`.
    [near, bodyId, read, n],
  );
}
