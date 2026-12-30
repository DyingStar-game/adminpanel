import { normalize, Vec3Schema } from '@dyingstar-admin/schemas';
import { useItem } from '@/hooks/queries';
import type { Mark } from '~/lib/marks';
import type { Selection } from '~/stores/view';
import type { World } from './useWorld';

/** Not always marks of the map: read by themselves, from the game's save, when they are not. */
const ALONE = ['rock', 'object', 'vehicle'];

/** The thing picked, on the map or not. */
export function usePicked(selection: Selection | null, world: World): Mark | undefined {
  const known = selection ? world.marks.find((m) => m.id === selection.id) : undefined;
  const alone = !known && selection && ALONE.includes(selection.kind) ? selection.id : undefined;
  const { data: item } = useItem(alone);
  if (known || !selection || !alone || !item) return known;
  const position = Vec3Schema.safeParse(item.object_data.position);
  const { x, y, z } = position.success ? position.data : { x: 0, y: 0, z: 0 };
  const at = normalize([x, y, z]);
  return at
    ? {
        id: alone,
        kind: selection.kind as Mark['kind'],
        objectType: item.object_type,
        name: null,
        at,
      }
    : undefined;
}
