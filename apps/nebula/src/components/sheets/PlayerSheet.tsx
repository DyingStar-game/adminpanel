import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { SanctionDialog } from '@/components/organisms/SanctionDialog';
import { Button } from '@/components/ui/button';
import { usePlayerProfile, usePlayerRecord } from '@/hooks/useModeration';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { NOWHERE } from '~/lib/placing';
import { useView } from '~/stores/view';
import { Doings } from '../Doings';
import { Tabs } from '../Tabs';
import { Belongings } from './Belongings';
import { MessagePlayer } from './MessagePlayer';
import { PersonMissions } from './PersonMissions';
import { PlayerStory } from './PlayerStory';
import { Purse } from './Purse';
import { Sheet } from './Sheet';

interface PlayerSheetProps {
  id: string;
  /** As the map knows them. */
  name: string | null;
  /** Null for a player the game has not placed. */
  where: string | null;
}

/** A player: where the game last saw them, and, for who moderates, their whole story. */
export function PlayerSheet({ id, name, where }: PlayerSheetProps) {
  const { n } = useNebulaText();
  const social = useAccess()({ service: 'social', permission: 'social.moderate' });
  if (social) return <KnownPlayer id={id} name={name} where={where} />;
  return (
    <Sheet
      kind={n('kinds.player')}
      title={name ?? n('kinds.player')}
      sentence={n('player.sentence')}
      footer={where}
    />
  );
}

const TABS = ['story', 'missions', 'doings', 'goods', 'money'] as const;
type Tab = (typeof TABS)[number];

function KnownPlayer({ id, name: known, where }: PlayerSheetProps) {
  const { n } = useNebulaText();
  const { t } = useTranslation();
  const access = useAccess();
  const place = useView((s) => s.place);
  const [doing, setDoing] = useState<'sanction' | 'message' | null>(null);
  const [tab, setTab] = useState<Tab>('story');
  const { data: record, isError } = usePlayerRecord(id);
  const { data: profile } = usePlayerProfile(id);
  const name = record?.displayName ?? known ?? n('kinds.player');
  const here = !!profile && profile.status !== 'offline';
  const may: Record<Tab, boolean> = {
    story: true,
    missions: access({ service: 'mission', permission: 'mission.read' }),
    doings: access({ service: 'universesimulator', permission: 'simulation.view' }),
    goods: access({ service: 'inventory', permission: 'inventory.read' }),
    money: access({ service: 'economie-wallets', permission: 'economie.walletRead' }),
  };
  const tabs = TABS.filter((id) => may[id]).map((id) => ({ id, label: n(`person.tabs.${id}`) }));
  return (
    <>
      <Sheet
        kind={n('kinds.player')}
        title={name}
        sentence={profile ? t(`moderation.player.status.${profile.status}`) : n('player.sentence')}
        figures={
          record
            ? [
                { value: record.reputation, label: t('moderation.player.reputation') },
                {
                  value: t('moderation.player.hours', {
                    count: Math.round(record.playtimeSeconds / 3600),
                  }),
                  label: t('moderation.player.playtime'),
                },
              ]
            : []
        }
        footer={where ?? n('player.nowhere')}
        actions={
          <>
            {here && access({ service: 'social-management', permission: 'social.notify' }) && (
              <Button size="sm" onClick={() => setDoing('message')}>
                {n('player.write')}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setDoing('sanction')}>
              {n('player.sanction')}
            </Button>
            {where && access({ service: 'persistence', permission: 'persistence.write' }) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => place({ ...NOWHERE, act: 'move', of: { kind: 'player', id }, name })}
              >
                {n('object.move')}
              </Button>
            )}
            <Button size="sm" variant="ghost" asChild>
              <Link to="/players/$playerId" params={{ playerId: id }}>
                {n('player.page')}
              </Link>
            </Button>
          </>
        }
      >
        {doing === 'message' && <MessagePlayer id={id} name={name} onDone={() => setDoing(null)} />}
        <Tabs label={n('person.about', { name })} tabs={tabs} active={tab} onPick={setTab} />
        {tab === 'story' &&
          (isError ? (
            <p className="text-sm text-fg-2">{n('desk.noPast')}</p>
          ) : (
            record && <PlayerStory record={record} />
          ))}
        {tab === 'missions' && <PersonMissions id={id} />}
        {tab === 'doings' && <Doings player={id} />}
        {tab === 'goods' && <Belongings type="player" id={id} />}
        {tab === 'money' && <Purse holder="players" id={id} name={name} />}
      </Sheet>
      {doing === 'sanction' && (
        <SanctionDialog playerId={id} playerName={name} onClose={() => setDoing(null)} />
      )}
    </>
  );
}
