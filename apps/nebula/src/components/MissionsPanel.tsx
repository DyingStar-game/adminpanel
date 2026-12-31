import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatAmount } from '@/lib/economy';
import { MISSION_CATEGORIES } from '@/lib/missionsSearch';
import { useMissionBalance } from '~/hooks/useCommerce';
import { useNebulaText } from '~/i18n';
import { readable } from '~/lib/words';
import { ListPanel } from './ListPanel';
import { UnpaidRewards } from './UnpaidRewards';

const PERIODS = [1, 7, 30] as const;

/** How the missions go: taken or left, by kind, what they paid, and who is still owed. */
export function MissionsPanel() {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(7);
  const { data, isError } = useMissionBalance(days);
  const count = (status: keyof NonNullable<typeof data>['byStatus']) => data?.byStatus[status] ?? 0;
  const top = Math.max(1, ...(data?.categories.map((c) => c.total) ?? []));
  const categoryName = (id: string) => {
    const known = MISSION_CATEGORIES.find((c) => c === id);
    return known ? t(`missions.categories.${known}`) : readable(id);
  };
  return (
    <ListPanel title={n('tools.missions')}>
      <div role="group" aria-label={n('balance.period')} className="flex gap-1">
        {PERIODS.map((d) => (
          <Button
            key={d}
            size="sm"
            variant={d === days ? 'secondary' : 'ghost'}
            aria-pressed={d === days}
            onClick={() => setDays(d)}
          >
            {n('balance.days', { count: d })}
          </Button>
        ))}
      </div>
      {isError && <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>}
      {data && (
        <div className="-mr-2 flex min-h-0 flex-col gap-4 overflow-y-auto pr-2">
          <p className="text-sm">
            {n('balance.sentence', {
              count: data.total,
              completed: count('completed'),
              active: count('active'),
              waiting: count('available'),
            })}
            {data.earned > 0 &&
              ` ${n('balance.earned', { amount: formatAmount(data.earned, 'credits', locale) })}`}
          </p>
          <ul aria-label={n('balance.kinds')} className="flex flex-col gap-2">
            {data.categories.map(({ category, total, completed }) => (
              <li key={category} className="text-sm">
                <span className="flex justify-between gap-2">
                  {categoryName(category)}
                  <span className="text-xs text-fg-3 tabular-nums">
                    {n('balance.done', { completed, total })}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/10"
                  style={{ width: `${(total / top) * 100}%` }}
                >
                  <span className="bg-success" style={{ width: `${(completed / total) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          {(data.unpaid.length > 0 || count('completed') > 0) && (
            <UnpaidRewards unpaid={data.unpaid} />
          )}
          {!data.complete && <p className="text-xs text-fg-3">{n('balance.partial')}</p>}
        </div>
      )}
      <Button size="sm" variant="ghost" className="self-start text-fg-2" asChild>
        <Link to="/missions" search={{ page: 1 }}>
          {n('balance.all')}
        </Link>
      </Button>
    </ListPanel>
  );
}
