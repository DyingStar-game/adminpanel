import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { EconomyStats } from '@dyingstar-admin/contracts/economie';
import { useCorporationNames, useEconomyStats } from '@/hooks/useEconomie';
import { usePlayerNames } from '@/hooks/useModeration';
import { formatAmount } from '@/lib/economy';
import { ECONOMY_PERIODS } from '@/lib/economySearch';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { pointAt } from '~/lib/points';
import { useView, type Selection } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';
import { Tabs } from './Tabs';
import { TimeChart } from './TimeChart';

const RICH = ['players', 'npcs', 'corporations'] as const;
type Rich = (typeof RICH)[number];
const KIND = {
  players: 'player',
  npcs: 'npc',
  corporations: 'corporation',
} as const satisfies Record<Rich, Selection['kind']>;
const PERIODS = ECONOMY_PERIODS.map(String);

/** The money of the game: how much there is, how fast it moves, what taxes take, who holds it. */
export function MoneyPanel() {
  const { n, locale } = useNebulaText();
  const [days, setDays] = useState('30');
  const [who, setWho] = useState<Rich>('players');
  const { data, isError } = useEconomyStats(Number(days));
  return (
    <ListPanel title={n('tools.economy')}>
      <Tabs
        label={n('money.period')}
        tabs={PERIODS.map((d) => ({ id: d, label: n('money.days', { count: Number(d) }) }))}
        active={days}
        onPick={setDays}
      />
      {isError && <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>}
      {data && (
        <div className="-mr-2 flex min-h-0 flex-col gap-4 overflow-y-auto pr-2">
          {data.moneySupply.map((m) => (
            <p key={m.currency}>
              <span className="block text-xl font-semibold tabular-nums">
                {formatAmount(m.total, m.currency, locale)}
              </span>
              <span className="text-xs text-fg-2">{n('money.supply', { count: m.accounts })}</span>
            </p>
          ))}
          <Days series={data.series} />
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{n('money.richest')}</h3>
            <Tabs
              label={n('money.richest')}
              tabs={RICH.map((id) => ({ id, label: n(`money.who.${id}`) }))}
              active={who}
              onPick={setWho}
            />
            <Richest who={who} stats={data} />
          </section>
        </div>
      )}
    </ListPanel>
  );
}

/** What moved and what taxes took, day by day, read under the pointer; else in all. */
function Days({ series }: Pick<EconomyStats, 'series'>) {
  const { n, locale } = useNebulaText();
  const [hour, setHour] = useState<number | null>(null);
  const points = series.map((day) => ({ ...day, hour: Date.parse(day.date) / 3_600_000 }));
  const last = points.at(-1);
  if (!last) return null;
  const under = hour === null ? null : pointAt(points, hour);
  const total = points.reduce(
    (sum, p) => ({ ...sum, volume: sum.volume + p.volume, tax: sum.tax + p.tax }),
    { ...last, volume: 0, tax: 0 },
  );
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        {under
          ? new Date(under.date).toLocaleDateString(locale, { dateStyle: 'medium' })
          : n('money.whole')}
      </h3>
      {(['volume', 'tax'] as const).map((figure) => (
        <TimeChart
          key={figure}
          title={n(`money.${figure}`)}
          current={points}
          value={(p) => p[figure]}
          format={() => formatAmount((under ?? total)[figure], 'credits', locale)}
          bounds={[0]}
          hour={hour}
          onHour={setHour}
          read={{ current: under ?? last }}
        />
      ))}
    </section>
  );
}

function Richest({ who, stats }: { who: Rich; stats: EconomyStats }) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const { selection, goTo } = useView();
  const rows = {
    players: stats.richestPlayers,
    npcs: stats.richestNpcs,
    corporations: stats.richestCorporations,
  }[who].filter((r) => r.balance > 0);
  const ids = rows.map((r) => r.holderId);
  const reads = useAccess()({ service: 'social', permission: 'social.moderate' });
  const people = usePlayerNames(reads && who !== 'corporations' ? ids : []);
  const corporations = useCorporationNames(reads && who === 'corporations' ? ids : []);
  if (rows.length === 0) return <p className="text-sm text-fg-2">{t('moderation.none')}</p>;
  return (
    <ul className="-mx-2">
      {rows.map((r) => (
        <li key={`${r.holderId}-${r.currency}`}>
          <DeskRow
            title={
              r.displayName ??
              people.get(r.holderId) ??
              corporations.get(r.holderId) ??
              n(`kinds.${KIND[who]}`)
            }
            detail={formatAmount(r.balance, r.currency, locale)}
            aside={null}
            picked={selection?.id === r.holderId}
            onPick={() => goTo({ kind: KIND[who], id: r.holderId })}
          />
        </li>
      ))}
    </ul>
  );
}
