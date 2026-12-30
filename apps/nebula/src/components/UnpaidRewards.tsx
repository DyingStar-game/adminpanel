import type { MissionBalance } from '@dyingstar-admin/contracts/mission';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { formatAmount } from '@/lib/economy';
import { useSettleMission } from '~/hooks/useCommerce';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';

/** Rewards earned and not received: each can be tried again, never paid twice. */
export function UnpaidRewards({ unpaid }: Pick<MissionBalance, 'unpaid'>) {
  const { n, locale } = useNebulaText();
  const settles = useCan()('mission.settle');
  const goTo = useView((s) => s.goTo);
  const settle = useSettleMission();
  if (unpaid.length === 0) return <p className="text-sm text-fg-2">{n('unpaid.none')}</p>;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-amber-400">
        {n('unpaid.title', { count: unpaid.length })}
      </h3>
      <ul className="flex flex-col gap-2">
        {unpaid.map((u) => {
          const kind = u.holderType === 'npc' ? 'npc' : 'player';
          return (
            <li key={`${u.missionId}/${u.playerId}`} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <button
                  type="button"
                  className="text-link hover:underline"
                  onClick={() => goTo({ kind, id: u.playerId })}
                >
                  {u.name ?? n(`kinds.${kind}`)}
                </button>
                <span className="block truncate text-xs text-fg-3">
                  {formatAmount(u.amount, 'credits', locale)} · {u.title}
                </span>
              </span>
              {settles && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={settle.isPending}
                  onClick={() => settle.mutate(u)}
                >
                  {n('unpaid.pay')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {(settle.isError || settle.data?.settled === false) && (
        <p role="alert" className="text-sm text-destructive">
          {n('unpaid.failed')}
        </p>
      )}
    </section>
  );
}
