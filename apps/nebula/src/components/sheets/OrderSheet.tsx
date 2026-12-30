import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useSimulationOrder } from '@/hooks/useSimulation';
import { useCancelOrder } from '@/hooks/useSimulationActions';
import { formatAmount } from '@/lib/economy';
import { formatQuantity } from '@/lib/simulation';
import { useResources } from '~/hooks/useResources';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { ConfirmButton } from '../ConfirmButton';
import { OrderLeg } from './OrderLeg';
import { Sheet } from './Sheet';

/** A delivery and the missions that carry it, in one place: who has it in hand, and stopping it. */
export function OrderSheet({ id, world }: { id: string; world: World }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const { goTo, follow } = useView.getState();
  const can = useCan();
  const cancel = useCancelOrder();
  const resources = useResources();
  const { data: order, isError } = useSimulationOrder(id);
  if (!order)
    return (
      <Sheet kind={n('kinds.order')} title="…" sentence={isError ? n('desk.unavailable') : ''} />
    );
  const good = resources.find((r) => r.id === order.resourceId);
  const names = new Map(world.network?.villages.map((v) => [v.id, v.name]));
  const name = (village: string | null | undefined) =>
    village ? (names.get(village) ?? '…') : t('simulation.map.mine');
  const open = order.status === 'planned' || order.status === 'in_progress';
  return (
    <Sheet
      kind={n('kinds.order')}
      title={`${formatQuantity(order.quantity, locale)} ${good?.unit ?? ''} · ${good?.label ?? '…'}`}
      sentence={`${n(`delivery.why.${order.trigger}`)} ${n(`delivery.now.${order.status}`)}`}
      figures={
        order.totalReward > 0
          ? [
              {
                value: formatAmount(order.totalReward, 'credits', locale),
                label: n('delivery.pays'),
              },
            ]
          : []
      }
      footer={ago(order.createdAt, locale)}
      actions={
        <>
          <Button
            size="sm"
            variant="outline"
            onClick={() => goTo({ kind: 'village', id: order.destinationVillageId })}
          >
            {name(order.destinationVillageId)}
          </Button>
          <Button size="sm" variant="outline" onClick={() => follow(order.resourceId)}>
            {n('chain.open')}
          </Button>
        </>
      }
    >
      {order.lastError && <p className="text-sm text-amber-400">{order.lastError}</p>}
      <ol className="flex flex-col gap-3">
        {(order.legs ?? []).map((leg) => (
          <li key={leg.id}>
            <OrderLeg leg={leg} from={name(leg.fromVillageId)} to={name(leg.toVillageId)} />
          </li>
        ))}
      </ol>
      {open && can('simulation.manage') && (
        <ConfirmButton
          label={n('delivery.cancel')}
          effect={n('delivery.cancelEffect')}
          confirm={n('delivery.cancel')}
          cancel={n('desk.back')}
          pending={cancel.isPending}
          onConfirm={() => cancel.mutate(order.id)}
        />
      )}
      {cancel.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
    </Sheet>
  );
}
