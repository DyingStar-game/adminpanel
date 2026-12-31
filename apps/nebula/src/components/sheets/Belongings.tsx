import type { HolderType } from '@dyingstar-admin/contracts/inventory';
import { formatQuantity } from '@/lib/simulation';
import { useAccess } from '~/hooks/useAccess';
import { useGoodsOf } from '~/hooks/usePeople';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import { readable } from '~/lib/words';

/** What someone or something owns: how much, and what of it is spoken for. */
export function Belongings({ type, id }: { type: HolderType; id: string }) {
  const { n, locale } = useNebulaText();
  const simulated = useAccess()({
    service: 'universesimulator',
    permission: 'simulation.view',
  });
  const names = new Map(useResources(simulated).map((r) => [r.inventoryGoodType, r.label]));
  const { data, isError } = useGoodsOf(type, id);
  if (isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!data) return null;
  const goods = data.stacks.filter((s) => s.quantity > 0);
  const nameOf = (good: string) => names.get(good) ?? readable(good.replaceAll('.', ' '));
  // The unique ones by kind: one does not read fifty identical crates.
  const unique = new Map<string, number>();
  for (const { goodType } of data.instances) unique.set(goodType, (unique.get(goodType) ?? 0) + 1);
  const left = data.instancesTotal - data.instances.length;
  if (goods.length === 0 && data.instancesTotal === 0)
    return <p className="text-sm text-fg-2">{n('person.owns.nothing')}</p>;
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {goods.map((s) => (
        <li key={s.goodType} className="flex justify-between gap-3">
          <span className="truncate">{nameOf(s.goodType)}</span>
          <span className="shrink-0 tabular-nums">
            {formatQuantity(s.quantity, locale)}
            {s.held + s.carried > 0 && (
              <span className="text-xs text-fg-3">
                {' '}
                {n('person.owns.busy', { count: formatQuantity(s.held + s.carried, locale) })}
              </span>
            )}
          </span>
        </li>
      ))}
      {[...unique].map(([good, count]) => (
        <li key={good} className="flex justify-between gap-3">
          <span className="truncate">{nameOf(good)}</span>
          <span className="tabular-nums">{count}</span>
        </li>
      ))}
      {left > 0 && <li className="text-xs text-fg-3">{n('desk.later', { count: left })}</li>}
    </ul>
  );
}
