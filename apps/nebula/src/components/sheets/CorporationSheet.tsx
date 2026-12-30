import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { CorporationEconomySettings } from '@/components/organisms/CorporationEconomySettings';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useCorporation, usePoliticalEntity, useSubsidiaries } from '@/hooks/useOrganisations';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { Tabs } from '../Tabs';
import { CorporationActions } from './CorporationActions';
import { CorporationMembers } from './CorporationMembers';
import { Purse } from './Purse';
import { Sheet } from './Sheet';

const TABS = ['members', 'money', 'subsidiaries'] as const;
type Tab = (typeof TABS)[number];

/** A corporation: who leads it, who works for it, its money and what it owns. */
export function CorporationSheet({ id }: { id: string }) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const access = useAccess();
  const can = useCan();
  const goTo = useView((s) => s.goTo);
  const [tab, setTab] = useState<Tab>('members');
  const [managing, setManaging] = useState(false);
  const { data: corporation, isError } = useCorporation(id);
  const home = usePoliticalEntity(corporation?.politicalEntityId ?? null).data;
  if (!corporation)
    return (
      <Sheet
        kind={n('kinds.corporation')}
        title="…"
        sentence={isError ? n('desk.unavailable') : ''}
      />
    );
  const { name, ceoId, parent, members } = corporation;
  const ceo = members.find((m) => m.playerId === ceoId);
  const wallets = (permission: 'economie.walletRead' | 'economie.corporationRead') =>
    access({ service: 'economie-wallets', permission });
  const purse = wallets('economie.walletRead');
  const rules = wallets('economie.corporationRead');
  const may: Record<Tab, boolean> = {
    members: true,
    money: purse || rules,
    subsidiaries: corporation.subsidiaryCount > 0,
  };
  const link = 'text-link hover:underline';
  return (
    <Sheet
      wide
      kind={`${n('kinds.corporation')} · ${corporation.ticker}`}
      title={name}
      sentence={corporation.description || n('corporation.sentence')}
      figures={[
        { value: corporation.memberCount, label: n('corporation.members') },
        { value: corporation.subsidiaryCount, label: n('corporation.subsidiaries') },
      ]}
      actions={
        <>
          {access({ service: 'social-management', permission: 'social.corporationWrite' }) && (
            <Button
              size="sm"
              variant={managing ? 'secondary' : 'outline'}
              aria-pressed={managing}
              onClick={() => setManaging(!managing)}
            >
              {n('power.manage')}
            </Button>
          )}
          <Button size="sm" variant="ghost" asChild>
            <Link
              to="/organisations/corporations/$corporationId"
              params={{ corporationId: id }}
              search={{ members: 1, children: 1 }}
            >
              {n('player.page')}
            </Link>
          </Button>
        </>
      }
    >
      {managing && <CorporationActions corporation={corporation} />}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {ceoId && (
          <>
            <dt className="text-fg-2">{t('organisations.ceo')}</dt>
            <dd>
              <button
                type="button"
                className={link}
                onClick={() => goTo({ kind: 'player', id: ceoId })}
              >
                {ceo?.displayName ?? n('kinds.player')}
              </button>
            </dd>
          </>
        )}
        {parent && (
          <>
            <dt className="text-fg-2">{t('organisations.holding')}</dt>
            <dd>
              <button
                type="button"
                className={link}
                onClick={() => goTo({ kind: 'corporation', id: parent.id })}
              >
                {parent.name}
              </button>
            </dd>
          </>
        )}
        {home && (
          <>
            <dt className="text-fg-2">{n('corporation.home')}</dt>
            <dd>
              <button
                type="button"
                className={link}
                onClick={() => goTo({ kind: 'power', id: home.id }, 'territory')}
              >
                {home.name}
              </button>
            </dd>
          </>
        )}
      </dl>
      <Tabs
        label={n('person.about', { name })}
        tabs={TABS.filter((tab) => may[tab]).map((tab) => ({
          id: tab,
          label: n(`corporation.tabs.${tab}`),
        }))}
        active={tab}
        onPick={setTab}
      />
      {tab === 'members' && <CorporationMembers corporation={corporation} managing={managing} />}
      {tab === 'money' && (
        <>
          {purse && <Purse holder="corporations" id={id} name={name} />}
          {rules && (
            <CorporationEconomySettings
              corporation={corporation}
              manages={can('economie.corporationManage')}
              onOpenPoliticalEntity={(power) => goTo({ kind: 'power', id: power }, 'territory')}
            />
          )}
        </>
      )}
      {tab === 'subsidiaries' && <Subsidiaries id={id} />}
    </Sheet>
  );
}

function Subsidiaries({ id }: { id: string }) {
  const { n } = useNebulaText();
  const goTo = useView((s) => s.goTo);
  const { data } = useSubsidiaries(id, 1);
  const left = data ? data.total - data.items.length : 0;
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {data?.items.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            className="text-link hover:underline"
            onClick={() => goTo({ kind: 'corporation', id: c.id })}
          >
            {c.name}
          </button>
        </li>
      ))}
      {left > 0 && <li className="text-xs text-fg-3">{n('desk.later', { count: left })}</li>}
    </ul>
  );
}
