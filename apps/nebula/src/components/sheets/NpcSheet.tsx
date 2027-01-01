import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { StudioLink } from '@/components/molecules/StudioLink';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useNpc } from '@/hooks/useNpcs';
import { usePanel } from '@/hooks/usePanel';
import { studioLink } from '@/lib/npcs';
import { useTranslation } from 'react-i18next';
import { useAccess } from '~/hooks/useAccess';
import { useNpcNames } from '~/hooks/useNpcWatch';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { statusText } from '~/lib/words';
import { useView } from '~/stores/view';
import { MoveButton } from '../MoveButton';
import { NpcInterventions } from './NpcInterventions';
import { Purse } from './Purse';
import { Sheet } from './Sheet';

interface NpcSheetProps {
  id: string;
  /** Null when the map does not have it. */
  mark: Mark | null;
  where: string | null;
  world: World;
}

/** An NPC: what it does now, sending it somewhere, and stepping in when it misbehaves. */
export function NpcSheet({ id, mark, where, world }: NpcSheetProps) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const can = useCan();
  const { data: panel } = usePanel();
  const send = useView((s) => s.send);
  const [steppingIn, setSteppingIn] = useState(false);
  const [money, setMoney] = useState(false);
  const purse = useAccess()({ service: 'economie-wallets', permission: 'economie.walletRead' });
  const { data } = useNpc(id);
  const { data: names } = useNpcNames(id);
  const name = mark?.name ?? data?.npc.displayName ?? n('kinds.npc');
  const studio = studioLink(panel?.npcStudioUrl, id);
  const moderates = can('npc.moderate');
  const before = [...new Set(names?.items.map((i) => i.oldName))].filter((old) => old !== name);
  return (
    <Sheet
      kind={n('kinds.npc')}
      title={name}
      sentence={
        mark?.live
          ? n('npc.doing', { status: statusText(n, world.states.get(id)) || '…' })
          : mark?.live === false
            ? n('npc.offline')
            : undefined
      }
      actions={
        <>
          {mark?.live && moderates && (
            <Button size="sm" onClick={() => send({ id, name })}>
              {n('npc.send')}
            </Button>
          )}
          {where && <MoveButton kind="npc" id={id} name={name} />}
          {moderates && (
            <Button
              size="sm"
              variant={steppingIn ? 'secondary' : 'outline'}
              aria-pressed={steppingIn}
              onClick={() => setSteppingIn(!steppingIn)}
            >
              {n('npc.interventions')}
            </Button>
          )}
          {purse && (
            <Button
              size="sm"
              variant={money ? 'secondary' : 'outline'}
              aria-pressed={money}
              onClick={() => setMoney(!money)}
            >
              {n('power.money')}
            </Button>
          )}
          {can('npc.view') && (
            <Button size="sm" variant="ghost" asChild>
              <Link to="/npcs/$npcId" params={{ npcId: id }} search={{ tab: 'overview' }}>
                {n('npc.page')}
              </Link>
            </Button>
          )}
        </>
      }
      footer={where}
    >
      {steppingIn && <NpcInterventions id={id} name={name} />}
      {money && <Purse holder="npcs" id={id} name={name} />}
      {before.length > 0 && (
        <p className="text-sm text-fg-2">{n('npc.formerly', { names: before.join(', ') })}</p>
      )}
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
