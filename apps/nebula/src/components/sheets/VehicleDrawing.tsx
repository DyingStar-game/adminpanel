import type { Item } from '@dyingstar-admin/schemas';
import { SchematicCard } from '@/components/organisms/SchematicCard';
import { useItemRefs } from '@/hooks/useItemRefs';
import { useSchematic } from '@/hooks/useSchematic';
import { useView } from '~/stores/view';

/** A vehicle as the panel draws it: doors, seats, parts, and its bed. A part opens its sheet. */
export function VehicleDrawing({ item }: { item: Item }) {
  const { schematic, contents } = useSchematic(item);
  const { resolveRef } = useItemRefs(item);
  const select = useView((s) => s.select);
  if (!schematic) return null;
  return (
    <SchematicCard
      schematic={schematic}
      data={item.object_data}
      resolveRef={resolveRef}
      contents={contents}
      onNavigate={(id) => {
        const ref = resolveRef(id);
        const player = ref.status === 'found' && ref.objectType === 'player';
        select({ kind: player ? 'player' : 'object', id });
      }}
    />
  );
}
