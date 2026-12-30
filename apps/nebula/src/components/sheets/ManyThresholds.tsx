import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSaveManyPolicies } from '@/hooks/useSimulationActions';
import { formatQuantity } from '@/lib/simulation';
import { useNebulaText } from '~/i18n';
import type { Network } from '~/lib/marks';
import { ConfirmButton } from '../ConfirmButton';
import { VillagePicker } from '../VillagePicker';

interface ManyThresholdsProps {
  resource: { id: string; label: string; unit: string };
  network: Network;
  onClose: () => void;
}

const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null);

/** The same thresholds of a good for several villages at once. */
export function ManyThresholds({ resource, network, onClose }: ManyThresholdsProps) {
  const { n, locale } = useNebulaText();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [min, setMin] = useState('');
  const [target, setTarget] = useState('');
  const save = useSaveManyPolicies();
  const villages = network.villages.map(({ id, name, stocks }) => {
    const stock = stocks.find((s) => s.resourceId === resource.id);
    return {
      id,
      name,
      note:
        stock?.minThreshold != null
          ? n('thresholds.now', {
              min: formatQuantity(stock.minThreshold, locale),
              target: formatQuantity(stock.targetLevel ?? stock.minThreshold, locale),
            })
          : n('thresholds.unset'),
    };
  });
  const [low, high] = [wholeNumber(min), wholeNumber(target)];
  const wrong = low !== null && high !== null && high < low;
  const amount = (value: number) => `${formatQuantity(value, locale)} ${resource.unit}`.trimEnd();
  return (
    <section
      aria-label={n('thresholds.title')}
      className="flex flex-col gap-3 rounded-lg border border-line-strong p-3"
    >
      <h3 className="text-sm font-medium">{n('thresholds.title')}</h3>
      <VillagePicker villages={villages} picked={picked} onChange={setPicked} />
      <div className="grid grid-cols-2 gap-2 text-sm">
        <label className="flex flex-col gap-1">
          {n('thresholds.min')}
          <Input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          {n('thresholds.target')}
          <Input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
      </div>
      <p className={wrong ? 'text-xs text-destructive' : 'text-xs text-fg-3'}>
        {n(wrong ? 'thresholds.wrong' : 'thresholds.hint')}
      </p>
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {picked.size > 0 && low !== null && high !== null && !wrong && (
          <ConfirmButton
            label={n('thresholds.go', { count: picked.size })}
            effect={n('thresholds.effect', {
              count: picked.size,
              resource: resource.label,
              min: amount(low),
              target: amount(high),
            })}
            confirm={n('thresholds.confirm')}
            cancel={n('desk.back')}
            pending={save.isPending}
            onConfirm={() =>
              save.mutate(
                {
                  villageIds: [...picked],
                  resourceId: resource.id,
                  minThreshold: low,
                  targetLevel: high,
                },
                { onSuccess: onClose },
              )
            }
          />
        )}
        <Button variant="ghost" size="sm" onClick={onClose}>
          {n('desk.back')}
        </Button>
      </div>
    </section>
  );
}
