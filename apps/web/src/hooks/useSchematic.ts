import type { Item } from '@dyingstar-admin/schemas';
import { hasContents, schematicFor } from '@/lib/schematics';
import { contentsOf, ownGoodsOf } from '@/lib/schematics/contents';
import { useItemsPage } from './queries';

/** Items carried read at once: beyond, the drawing counts those it got. */
const CONTENTS_PAGE_SIZE = 50;

/** The drawing of an item, when its scene has one, and what it carries (read live). */
export function useSchematic(item: Item) {
  const schematic = schematicFor(item.object_data.scenename);
  const children = useItemsPage({ parentId: item.object_uuid }, 1, CONTENTS_PAGE_SIZE, {
    live: true,
    enabled: !!schematic && hasContents(schematic),
  });
  // A crate's own load (ADR 0029), else what its children are.
  const own = schematic ? ownGoodsOf(schematic, item.object_data) : [];
  const contents =
    own.length > 0
      ? own
      : schematic && children.data
        ? contentsOf(schematic, item.object_data, children.data.items)
        : undefined;
  return { schematic, contents };
}
