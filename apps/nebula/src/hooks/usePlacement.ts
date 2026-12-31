import { useMemo } from 'react';
import { useItem } from '@/hooks/queries';
import { frameOf } from '@/lib/spawn';
import { facingOf, groundUnder, placement } from '~/lib/placing';
import { useView } from '~/stores/view';
import type { World } from './useWorld';

/** What is being placed: the thing as the game saved it, and where it would stand. */
export function usePlacement(world: World, body: { id: string; radius: number } | undefined) {
  const placing = useView((s) => s.placing);
  const id = placing?.of?.id;
  const { data: item = null, refetch } = useItem(id);
  // Placed in a building, it is taken out of it; deeper than that, nobody knows where it is.
  const holder = item?.object_data.parent_id;
  const inside = !!item && !!body && holder !== body.id;
  const around = useItem((inside && holder) || undefined);
  const frame =
    around.data && around.data.object_data.parent_id === body?.id ? frameOf(around.data) : null;
  const { marks, groundRadius } = world;
  return useMemo(() => {
    if (!placing || !body) return null;
    const known = placing.act === 'new' || !!item;
    const stuck = inside && !frame && !around.isPending;
    const ground = placing.at && groundUnder(marks, placing.at, body.radius, id);
    const preset =
      ground && known && !(inside && !frame)
        ? placement(placing, body.id, groundRadius + ground.altitude, item, frame)
        : null;
    return {
      placing,
      item,
      refetch,
      /** Too deep in other things to be taken out from here. */
      stuck,
      ground,
      preset,
      facing: preset && facingOf(preset),
      from: placing.act === 'move' ? marks.find((m) => m.id === id)?.at : undefined,
    };
  }, [placing, body, item, inside, frame, around.isPending, marks, groundRadius, id, refetch]);
}
export type Placement = NonNullable<ReturnType<typeof usePlacement>>;
