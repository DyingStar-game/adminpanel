import { useState } from 'react';
import type { OrderStatus } from '@dyingstar-admin/contracts/universesimulator';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useSimulationOrders } from '@/hooks/useSimulation';
import { formatQuantity } from '@/lib/simulation';
import { useResources } from '~/hooks/useResources';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { DeskRow } from './desk/DeskRow';
import { ListPanel } from './ListPanel';
import { SendDelivery } from './SendDelivery';

const ROWS = 50;
/** What moves, what waits, what went wrong, what is over. */
const STATUSES = ['in_progress', 'planned', 'failed', 'completed'] as const satisfies OrderStatus[];

/** The deliveries the villages wait for: each opens its own story, and one may send another. */
export function OrdersPanel({ world }: { world: World }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const { selection, select, resource } = useView();
  const [status, setStatus] = useState<OrderStatus>('in_progress');
  const [sending, setSending] = useState(false);
  const { data, isError } = useSimulationOrders({ status, resource });
  const resources = new Map(useResources().map((r) => [r.id, r]));
  const villages = new Map(world.network?.villages.map((v) => [v.id, v.name]));
  const manages = useCan()('simulation.manage');
  const rows = data?.items.slice(0, ROWS) ?? [];
  return (
    <ListPanel title={n('tools.orders')}>
      {manages &&
        (sending ? (
          <SendDelivery world={world} onDone={() => setSending(false)} />
        ) : (
          <Button size="sm" className="self-start" onClick={() => setSending(true)}>
            {n('delivery.open')}
          </Button>
        ))}
      <div role="group" aria-label={t('simulation.orders.status')} className="flex flex-wrap gap-1">
        {STATUSES.map((id) => (
          <Button
            key={id}
            size="sm"
            variant={id === status ? 'secondary' : 'ghost'}
            aria-pressed={id === status}
            onClick={() => setStatus(id)}
          >
            {n(`delivery.statuses.${id}`)}
          </Button>
        ))}
      </div>
      {(isError || data?.total === 0) && (
        <p role="status" className="text-sm text-fg-2">
          {n(isError ? 'desk.unavailable' : 'delivery.none')}
        </p>
      )}
      <ul className="-mx-2 min-h-24 overflow-y-auto">
        {rows.map((order) => {
          const good = resources.get(order.resourceId);
          const to = villages.get(order.destinationVillageId) ?? '…';
          const from = order.originVillageId
            ? (villages.get(order.originVillageId) ?? '…')
            : t('simulation.map.mine');
          return (
            <li key={order.id}>
              <DeskRow
                title={`${formatQuantity(order.quantity, locale)} ${good?.unit ?? ''} · ${good?.label ?? '…'}`}
                detail={from === to ? to : `${from} → ${to}`}
                aside={ago(order.createdAt, locale)}
                picked={selection?.id === order.id}
                onPick={() => select({ kind: 'order', id: order.id })}
              />
            </li>
          );
        })}
      </ul>
      {data && data.total > rows.length && (
        <p className="text-xs text-fg-3">
          {n('list.shown', { shown: rows.length, total: data.total })}
        </p>
      )}
    </ListPanel>
  );
}
