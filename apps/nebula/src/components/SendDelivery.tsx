import { useDeferredValue, useState } from 'react';
import type { PanelOrder } from '@dyingstar-admin/contracts/universesimulator';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { formatAmount } from '@/lib/economy';
import { formatDistance } from '@/lib/format';
import { formatQuantity } from '@/lib/simulation';
import { useOrderPreview, useSendOrder } from '~/hooks/useCommerce';
import { useResources } from '~/hooks/useResources';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';

const NEAREST = 'nearest';

interface SendDeliveryProps {
  world: World;
  /** The village it is for, when it is known. */
  to?: string;
  onDone: () => void;
}

/**
 * Has goods carried from a village to another: a mission for the players, paid by the treasury. The
 * simulator says where it would leave from and what it would pay before anything is ordered.
 */
export function SendDelivery({ world, to, onDone }: SendDeliveryProps) {
  const { n, locale } = useNebulaText();
  const { select, resource } = useView();
  const resources = useResources();
  const villages = world.network?.villages ?? [];
  const [good, setGood] = useState(resource);
  const [destination, setDestination] = useState(to);
  const [origin, setOrigin] = useState(NEAREST);
  const [quantity, setQuantity] = useState('');
  const count = Number(quantity);
  const order: PanelOrder | null =
    good && destination && origin !== destination && Number.isInteger(count) && count > 0
      ? {
          resourceId: good,
          destinationVillageId: destination,
          quantity: count,
          ...(origin === NEAREST ? {} : { originVillageId: origin }),
        }
      : null;
  // Typing a quantity asks once it settles; what is confirmed is what was priced.
  const priced = useDeferredValue(order && JSON.stringify(order));
  const wish = priced ? (JSON.parse(priced) as PanelOrder) : null;
  const { data: preview, error } = useOrderPreview(wish);
  const send = useSendOrder();
  const ready = preview && priced === JSON.stringify(order);
  const names = new Map(villages.map((v) => [v.id, v.name]));
  const choices = villages.map(({ id, name }) => ({ value: id, label: name }));
  const what = resources.find((r) => r.id === good);
  const refused = send.error ?? error;
  const pay = preview ? formatAmount(preview.reward, preview.currency, locale) : '';
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line-strong p-3">
      <OptionSelect<string>
        label={n('delivery.what')}
        placeholder={n('delivery.what')}
        value={good}
        options={resources.map((r) => ({ value: r.id, label: r.label }))}
        onChange={setGood}
      />
      <Input
        type="number"
        min={1}
        value={quantity}
        aria-label={n('delivery.quantity')}
        placeholder={`${n('delivery.quantity')}${what?.unit ? ` (${what.unit})` : ''}`}
        onChange={(event) => setQuantity(event.target.value)}
      />
      {!to && (
        <OptionSelect<string>
          label={n('delivery.to')}
          placeholder={n('delivery.to')}
          value={destination}
          options={choices}
          onChange={setDestination}
        />
      )}
      <OptionSelect<string>
        label={n('delivery.from')}
        value={origin}
        options={[
          { value: NEAREST, label: n('delivery.nearest') },
          ...choices.filter((c) => c.value !== destination),
        ]}
        onChange={setOrigin}
      />
      {ready && (
        <p className="text-sm text-fg-2">
          {n('delivery.preview', {
            from: names.get(preview.originVillageId) ?? '…',
            distance: formatDistance(preview.distanceM, locale),
            pay,
          })}
          {preview.available < count && (
            <span className="block text-amber-400">
              {n('delivery.tooFew', {
                from: names.get(preview.originVillageId) ?? '…',
                quantity: formatQuantity(preview.available, locale),
              })}
            </span>
          )}
        </p>
      )}
      {refused && (
        <p role="alert" className="text-sm text-destructive">
          {n(
            refused instanceof ApiError && refused.status === 409
              ? 'delivery.noWay'
              : 'desk.failed',
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {ready && order && (
          <ConfirmButton
            label={n('delivery.send')}
            effect={n('delivery.effect', { pay })}
            confirm={n('delivery.send')}
            cancel={n('desk.back')}
            pending={send.isPending}
            onConfirm={() =>
              send.mutate(order, {
                onSuccess: (made) => {
                  onDone();
                  if (made) select({ kind: 'order', id: made.id });
                },
              })
            }
          />
        )}
        <Button size="sm" variant="ghost" onClick={onDone}>
          {n('delivery.close')}
        </Button>
      </div>
    </div>
  );
}
