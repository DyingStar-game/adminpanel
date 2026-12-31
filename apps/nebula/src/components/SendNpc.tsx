import { toast } from 'sonner';
import { Vec3Schema } from '@dyingstar-admin/schemas';
import { Button } from '@/components/ui/button';
import { useItem } from '@/hooks/queries';
import { useModerateNpc } from '@/hooks/useNpcActions';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { useView } from '~/stores/view';
import { Panel } from './Panel';

interface SendNpcProps {
  npc: { id: string; name: string };
  destination: Mark | null;
  onDone: () => void;
}

/**
 * Sending an NPC by picking a place on the map instead of typing coordinates. The position is
 * the place's own, as the game saved it, in the frame it is saved in.
 */
export function SendNpc({ npc, destination, onDone }: SendNpcProps) {
  const { n } = useNebulaText();
  const send = useView((s) => s.send);
  const moderate = useModerateNpc();
  const place = useItem(destination?.id);
  const position = Vec3Schema.safeParse(place.data?.object_data.position);
  const frame = place.data?.object_data.parent_id;
  const name = destination?.name ?? destination?.objectType ?? '';
  const stop = () => {
    send(null);
    onDone();
  };
  const confirm = () => {
    if (!position.success) return;
    moderate.mutate(
      {
        id: npc.id,
        action: {
          kind: 'move',
          body: {
            kind: 'go_to_position',
            position: position.data,
            ...(frame ? { frame } : {}),
          },
        },
      },
      {
        onSuccess: () => {
          toast.success(n('npc.sent', { name: npc.name, place: name }));
          stop();
        },
        onError: (error) => void toast.error(error.message),
      },
    );
  };
  return (
    <Panel
      role="status"
      className="top-20 left-1/2 flex -translate-x-1/2 items-center gap-3 px-4 py-2.5 text-sm"
    >
      {destination ? (
        <>
          {place.data && !position.success
            ? n('npc.noPosition')
            : n('npc.sendTo', { name: npc.name, place: name })}
          <Button size="sm" disabled={!position.success || moderate.isPending} onClick={confirm}>
            {n('npc.confirmSend')}
          </Button>
        </>
      ) : (
        n('npc.sending', { name: npc.name })
      )}
      <Button variant="ghost" size="sm" onClick={stop}>
        {n('engine.cancel')}
      </Button>
    </Panel>
  );
}
