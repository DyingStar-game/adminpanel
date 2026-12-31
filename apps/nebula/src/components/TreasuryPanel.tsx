import { useTranslation } from 'react-i18next';
import { useMintEvents, useSimulationDashboard } from '@/hooks/useSimulation';
import { formatAmount } from '@/lib/economy';
import { simulationErrorKey } from '@/lib/simulation';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { ListPanel } from './ListPanel';

const LAST = 20;

/** The purse that pays the deliveries: what is left, what is promised, when it was filled. */
export function TreasuryPanel() {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const dashboard = useSimulationDashboard();
  const events = useMintEvents();
  const treasury = dashboard.data?.treasury;
  const amount = (value: number) => formatAmount(value, treasury?.currency ?? 'credits', locale);
  const error = dashboard.error ?? events.error;
  const { balance = null, floor = 0 } = treasury ?? {};
  return (
    <ListPanel title={n('tools.treasury')}>
      <p className="text-sm text-fg-2">{n('treasury.about')}</p>
      {error && <p className="text-sm text-fg-2">{t(simulationErrorKey(error))}</p>}
      {treasury && (
        <>
          <p>
            <span className="block text-xl font-semibold tabular-nums">
              {balance === null ? n('treasury.unknown') : amount(balance)}
            </span>
            <span
              className={
                balance !== null && balance < floor
                  ? 'block text-xs text-amber-400'
                  : 'block text-xs text-fg-2'
              }
            >
              {n('treasury.floor', { amount: amount(floor) })}
            </span>
          </p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <dt className="text-fg-2">{n('treasury.promised')}</dt>
            <dd className="tabular-nums">{amount(treasury.escrowed)}</dd>
            <dt className="text-fg-2">{n('treasury.issued')}</dt>
            <dd className="tabular-nums">{amount(treasury.minted24h)}</dd>
          </dl>
        </>
      )}
      {events.data && (
        <section className="flex min-h-0 flex-col gap-2">
          <h3 className="text-sm font-semibold">{n('treasury.filled')}</h3>
          {events.data.items.length === 0 && (
            <p className="text-sm text-fg-2">{t('simulation.treasury.none')}</p>
          )}
          <ul className="-mr-2 flex flex-col gap-2 overflow-y-auto pr-2">
            {events.data.items.slice(0, LAST).map((e) => (
              <li key={e.id} className="text-sm">
                <span className="flex justify-between gap-2">
                  <span className="tabular-nums">+{amount(e.amount)}</span>
                  <span className="text-xs text-fg-3">{ago(e.createdAt, locale)}</span>
                </span>
                <span className="block truncate text-xs text-fg-3">{e.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </ListPanel>
  );
}
