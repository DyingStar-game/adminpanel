import type { VillageStock } from '@dyingstar-admin/contracts/universesimulator';
import { formatAutonomy, formatQuantity, HEALTH_COLORS } from '@/lib/simulation';
import { useNebulaText } from '~/i18n';
import { needHealth } from '~/lib/marks';

interface StockGaugeProps {
  stock: VillageStock;
  name: string;
  unit: string;
  /** Opens the resource's chain: why it is missing. */
  onFollow?: (() => void) | undefined;
  /** Opens the thresholds; none for who may not change them. */
  onAdjust?: (() => void) | undefined;
}

/** A stock against its target, with the line under which the village orders more. */
export function StockGauge({ stock, name, unit, onFollow, onAdjust }: StockGaugeProps) {
  const { n, locale } = useNebulaText();
  const health = needHealth(stock);
  const full = Math.max(stock.targetLevel ?? 0, stock.available, stock.minThreshold ?? 0, 1);
  const share = (value: number) => `${Math.min(100, Math.max(0, (value / full) * 100))}%`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        {onFollow ? (
          <button
            type="button"
            title={n('chain.open')}
            className="truncate underline decoration-line-strong underline-offset-4 hover:text-link"
            onClick={onFollow}
          >
            {name}
          </button>
        ) : (
          <span className="truncate">{name}</span>
        )}
        <span className="shrink-0 font-medium tabular-nums">
          {formatQuantity(stock.available, locale)} {unit}
        </span>
      </div>
      <div
        role="meter"
        aria-label={`${name}: ${n(`health.${health}`)}`}
        aria-valuenow={stock.available}
        aria-valuemin={0}
        aria-valuemax={full}
        className="relative h-2 rounded-full bg-white/10"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: share(stock.available), background: HEALTH_COLORS[health] }}
        />
        {stock.minThreshold != null && (
          <span
            className="absolute -inset-y-1 w-0.5 bg-foreground"
            style={{ left: share(stock.minThreshold) }}
          />
        )}
      </div>
      <div className="flex justify-between gap-2 text-xs text-fg-3">
        <span>
          {[
            n(health === 'none' ? 'village.notNeeded' : `health.${health}`),
            ...(stock.autonomyHours != null
              ? [n('village.lasts', { time: formatAutonomy(stock.autonomyHours, locale) })]
              : []),
            ...(stock.minThreshold != null && stock.targetLevel != null
              ? [
                  n('village.threshold', {
                    min: formatQuantity(stock.minThreshold, locale),
                    target: formatQuantity(stock.targetLevel, locale),
                  }),
                ]
              : []),
          ].join(' · ')}
        </span>
        {onAdjust && (
          <button type="button" className="shrink-0 text-link hover:underline" onClick={onAdjust}>
            {n('village.adjust')}
          </button>
        )}
      </div>
    </div>
  );
}
