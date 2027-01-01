import { Button } from '@/components/ui/button';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { NOWHERE } from '~/lib/placing';
import { useView } from '~/stores/view';

/** Starts moving a player or an NPC: where to is then clicked on the map. */
export function MoveButton({
  kind,
  id,
  name,
}: {
  kind: 'player' | 'npc';
  id: string;
  name: string;
}) {
  const { n } = useNebulaText();
  const place = useView((s) => s.place);
  const writes = useAccess()({ service: 'persistence', permission: 'persistence.write' });
  if (!writes) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => place({ ...NOWHERE, act: 'move', of: { kind, id }, name })}
    >
      {n('object.move')}
    </Button>
  );
}
