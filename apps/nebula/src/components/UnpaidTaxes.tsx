import { useState } from 'react';
import type { OutstandingTax } from '@dyingstar-admin/contracts/economie';
import { Pagination } from '@/components/molecules/Pagination';
import { useCorporationNames } from '@/hooks/useEconomie';
import { usePlayerNames } from '@/hooks/useModeration';
import { formatAmount } from '@/lib/economy';
import { useAccess } from '~/hooks/useAccess';
import { useOutstandingTaxes } from '~/hooks/useOutstandingTaxes';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';

interface UnpaidTaxesProps {
  world: Pick<World, 'hierarchy'>;
  /** Owed to this power only. */
  power?: string;
  size?: number;
}

/** Who still owes taxes, how much, to whom and since when. */
export function UnpaidTaxes({ world, power, size = 20 }: UnpaidTaxesProps) {
  const { n, locale } = useNebulaText();
  const [page, setPage] = useState(1);
  const { selection, goTo } = useView();
  const { data, isError } = useOutstandingTaxes(power, { page, size });
  const reads = useAccess()({ service: 'social', permission: 'social.moderate' });
  const ids = (company: boolean) =>
    (reads ? (data?.items ?? []) : [])
      .filter((tax) => (tax.debtorType === 'corporation') === company)
      .map((tax) => tax.debtorId);
  const people = usePlayerNames(ids(false));
  const corporations = useCorporationNames(ids(true));
  if (isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!data) return null;
  if (data.total === 0) return <p className="text-sm text-fg-2">{n('taxDebts.none')}</p>;
  const about = (tax: OutstandingTax) =>
    [
      ...(power ? [] : [world.hierarchy.get(tax.entityId)?.name ?? n('kinds.power')]),
      n('taxDebts.times', { count: tax.debts }),
      ago(tax.since, locale),
    ].join(' · ');
  return (
    <>
      <p className="text-sm text-fg-2">
        {n('taxDebts.owed', {
          count: data.total,
          amount: data.owed.map((o) => formatAmount(o.amount, o.currency, locale)).join(', '),
        })}
      </p>
      <ul className="-mx-2">
        {data.items.map((tax) => (
          <li key={`${tax.debtorId}/${tax.entityId}/${tax.currency}`}>
            <DeskRow
              title={
                people.get(tax.debtorId) ??
                corporations.get(tax.debtorId) ??
                n(`kinds.${tax.debtorType}`)
              }
              detail={about(tax)}
              aside={formatAmount(tax.amount, tax.currency, locale)}
              picked={selection?.id === tax.debtorId}
              onPick={() => goTo({ kind: tax.debtorType, id: tax.debtorId })}
            />
          </li>
        ))}
      </ul>
      {data.total > size && (
        <Pagination page={page} pageSize={size} total={data.total} onPageChange={setPage} />
      )}
    </>
  );
}
