import { Link } from '@tanstack/react-router';
import { StudioLink } from '@/components/molecules/StudioLink';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { usePanel } from '@/hooks/usePanel';
import { studioLink } from '@/lib/npcs';
import { useTranslation } from 'react-i18next';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { statusText } from '~/lib/words';
import { useView } from '~/stores/view';
import { Sheet } from './Sheet';

/** An NPC: what it does now, sending it somewhere, and every intervention of the gateway. */
export function NpcSheet({ mark, where, world }: { mark: Mark; where: string; world: World }) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const can = useCan();
  const { data: panel } = usePanel();
  const send = useView((s) => s.send);
  const name = mark.name ?? n('kinds.npc');
  const studio = studioLink(panel?.npcStudioUrl, mark.id);
  const moderates = can('npc.moderate');
  return (
    <Sheet
      kind={n('kinds.npc')}
      title={name}
      sentence={
        mark.live
          ? n('npc.doing', { status: statusText(n, world.states.get(mark.id)) || '…' })
          : n('npc.offline')
      }
      actions={
        <>
          {mark.live && moderates && (
            <Button size="sm" onClick={() => send({ id: mark.id, name })}>
              {n('npc.send')}
            </Button>
          )}
          {moderates && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/npcs/$npcId" params={{ npcId: mark.id }} search={{ tab: 'moderation' }}>
                {n('npc.interventions')}
              </Link>
            </Button>
          )}
          <Button size="sm" variant="outline" asChild>
            <Link to="/npcs/$npcId" params={{ npcId: mark.id }} search={{ tab: 'overview' }}>
              {n('npc.page')}
            </Link>
          </Button>
        </>
      }
      footer={where}
    >
      {studio && (
        <StudioLink
          href={studio}
          size="sm"
          label={t('npcs.studio.manage')}
          newTab={t('npcs.studio.newTab')}
        />
      )}
    </Sheet>
  );
}
