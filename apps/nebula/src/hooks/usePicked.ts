import { normalize, toParentFrame, Vec3Schema, type Item, type V } from '@dyingstar-admin/schemas';
import { useAncestors, useItem } from '@/hooks/queries';
import type { Mark } from '~/lib/marks';
import { useView, type Selection } from '~/stores/view';
import type { World } from './useWorld';

/** Not always marks of the map: read by themselves, from the game's save, when they are not. */
const ALONE = ['rock', 'object', 'vehicle'];

const NOWHERE = { x: 0, y: 0, z: 0 };
const vectorOf = (value: unknown) => Vec3Schema.safeParse(value).data ?? NOWHERE;
const coordinates = (item: Item): V => {
  const { x, y, z } = vectorOf(item.object_data.position);
  return [x, y, z];
};

/** Where a thing is on its body, through all it is in, the outermost first: a box on a shelf. */
export const placeThrough = (item: Item, holders: readonly Item[]): V =>
  holders.reduceRight<V>(
    (local, holder) =>
      toParentFrame(local, coordinates(holder), vectorOf(holder.object_data.rotation)),
    coordinates(item),
  );

/** The thing picked, on the map or not. */
export function usePicked(selection: Selection | null, world: World): Mark | undefined {
  const bodyId = useView((s) => s.bodyId);
  const known = selection ? world.marks.find((m) => m.id === selection.id) : undefined;
  const alone = !known && selection && ALONE.includes(selection.kind) ? selection.id : undefined;
  const { data: item } = useItem(alone);
  const { data: chain } = useAncestors(alone);
  if (known || !selection || !alone || !item || !chain) return known;
  const body = chain.ancestors.findIndex((a) => a.object_uuid === bodyId);
  if (body < 0) return undefined;
  const holders = chain.ancestors.slice(body + 1);
  const at = normalize(placeThrough(item, holders));
  return at
    ? {
        id: alone,
        kind: selection.kind as Mark['kind'],
        objectType: item.object_type,
        name: null,
        at,
        ...(holders.length ? { inside: true } : {}),
      }
    : undefined;
}
