import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { TaxSettings } from '@/components/organisms/TaxSettings';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { usePoliticalSettings } from '@/hooks/useEconomie';
import { usePoliticalEntity } from '@/hooks/useOrganisations';
import { MINTING_LEVELS } from '@/lib/economy';
import { formatQuantity } from '@/lib/simulation';
import { useAccess } from '~/hooks/useAccess';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { byRank, type Power } from '~/lib/powers';
import { villagesUnder } from '~/lib/territories';
import { useView } from '~/stores/view';
import { PowerChain } from '../PowerChain';
import { UnpaidTaxes } from '../UnpaidTaxes';
import { PowerActions } from './PowerActions';
import { PowerMembers } from './PowerMembers';
import { Purse } from './Purse';
import { Sheet } from './Sheet';

/** Powers below shown at once; its page has the rest. */
const BELOW = 12;

/** A power of any level: who leads it, what it holds, what is above and below, its laws. */
export function PowerSheet({ power, world }: { power: Power; world: World }) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const access = useAccess();
  const { goTo, showLaws } = useView.getState();
  const [managing, setManaging] = useState(false);
  const [money, setMoney] = useState(false);
  const can = useCan();
  const reads = access({ service: 'social', permission: 'social.moderate' });
  const manages = access({ service: 'social-management', permission: 'social.politicsWrite' });
  const laws = access({ service: 'law', permission: 'law.write' });
  const taxes = access({ service: 'economie-wallets', permission: 'economie.politicsRead' });
  const entity = usePoliticalEntity(reads ? power.id : null);
  const settings = usePoliticalSettings(power.id, taxes);

  const { hierarchy, communes, network } = world;
  const villages = new Set(villagesUnder(hierarchy, communes, power.id));
  const people = (network?.villages ?? [])
    .filter((v) => villages.has(v.id))
    .reduce((sum, v) => sum + v.population, 0);
  const above = hierarchy.chain(power.id).slice(1);
  const below = [...hierarchy.children(power.id)].sort(byRank);
  const head = entity.data?.members.find((m) => m.playerId === entity.data?.headId);
  const parent = above[0];
  const percent = (bps: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(
      bps / 10_000,
    );

  return (
    <Sheet
      wide={money}
      kind={t(`moderation.player.political.${power.level}`)}
      title={power.name}
      sentence={
        reads && entity.data
          ? head
            ? n('power.ledBy', { name: head.displayName, office: head.office.name })
            : n('power.noHead')
          : n(parent ? 'power.belongs' : 'power.independent', { name: parent?.name ?? '' })
      }
      figures={[
        { value: villages.size, label: n('power.villages') },
        { value: formatQuantity(people, locale), label: n('village.people') },
        { value: below.length, label: n('power.below') },
      ]}
      actions={
        <>
          {laws && (
            <Button size="sm" onClick={() => showLaws(power.id)}>
              {n('power.laws')}
            </Button>
          )}
          {reads && (
            <Button size="sm" variant="outline" asChild>
              <Link
                to="/organisations/politics/$entityId"
                params={{ entityId: power.id }}
                search={{ members: 1, children: 1 }}
              >
                {n('power.page')}
              </Link>
            </Button>
          )}
          {taxes && (
            <Button
              size="sm"
              variant={money ? 'secondary' : 'outline'}
              aria-pressed={money}
              onClick={() => setMoney(!money)}
            >
              {n('power.money')}
            </Button>
          )}
          {manages && entity.data && (
            <Button
              size="sm"
              variant={managing ? 'secondary' : 'outline'}
              aria-pressed={managing}
              onClick={() => setManaging(!managing)}
            >
              {n('power.manage')}
            </Button>
          )}
        </>
      }
    >
      {managing && entity.data && <PowerActions entity={entity.data} />}
      {money && taxes && (
        <Purse
          holder="politics"
          id={power.id}
          name={power.name}
          mintable={MINTING_LEVELS.includes(power.level)}
        />
      )}
      {money && taxes && (
        <TaxSettings
          entity={{ id: power.id, name: power.name, type: power.level }}
          manages={can('economie.politicsManage')}
        />
      )}
      {money && taxes && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{n('tools.unpaid')}</h3>
          <UnpaidTaxes world={world} power={power.id} size={5} />
        </section>
      )}
      {!money && settings.data && (
        <p className="text-sm text-fg-2">
          {n('power.taxes', {
            corporate: percent(settings.data.corporateTaxBps),
            income: percent(settings.data.incomeTaxBps),
          })}
        </p>
      )}
      {entity.data && <PowerMembers entity={entity.data} />}
      <PowerChain chain={above} label={n('power.above')} />
      {below.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-medium">{n('power.holds')}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {below.slice(0, BELOW).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  title={t(`moderation.player.political.${p.level}`)}
                  className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-fg-2 hover:border-link hover:text-link"
                  onClick={() => goTo({ kind: 'power', id: p.id })}
                >
                  {p.name}
                </button>
              </li>
            ))}
            {below.length > BELOW && (
              <li className="py-1 text-xs text-fg-3">+{below.length - BELOW}</li>
            )}
          </ul>
        </section>
      )}
    </Sheet>
  );
}
