import { TrendChart } from '@/components/molecules/TrendChart';
import { usePriceHistory } from '@/hooks/useSimulation';
import { formatPrice } from '@/lib/simulation';
import { useVillagePrices } from '~/hooks/useCommerce';
import { useNebulaText } from '~/i18n';
import { momentText } from '~/lib/words';

interface ResourcePricesProps {
  resource: string;
  label: string;
  nameOf: (village: string) => string;
  onPick: (village: string) => void;
}

/** What a resource costs: its last day, where it is cheapest and where it is dearest. */
export function ResourcePrices({ resource, label, nameOf, onPick }: ResourcePricesProps) {
  const { n, locale } = useNebulaText();
  const { data: history } = usePriceHistory(resource);
  const { data } = useVillagePrices();
  const prices = (data?.items ?? [])
    .filter((p) => p.resourceId === resource)
    .sort((a, b) => a.sellPrice - b.sellPrice);
  const [cheapest, dearest] = [prices[0], prices.at(-1)];
  if (!cheapest || !dearest) return null;
  const ends =
    cheapest === dearest || cheapest.sellPrice === dearest.sellPrice
      ? []
      : ([
          ['prices.cheapest', cheapest],
          ['prices.dearest', dearest],
        ] as const);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('prices.title')}</h3>
      <TrendChart
        size="compact"
        fromZero={false}
        label={n('prices.trend', { resource: label })}
        points={(history?.points ?? []).map((p) => ({
          t: Date.parse(p.computedAt),
          v: p.unitPrice,
        }))}
        formatValue={(value) => formatPrice(value, locale)}
        formatTime={(ms) => momentText(new Date(ms).toISOString(), locale)}
        empty="…"
      />
      {ends.length === 0 && (
        <p className="text-sm text-fg-2">
          {n('prices.same', { price: formatPrice(cheapest.sellPrice, locale) })}
        </p>
      )}
      <ul className="flex flex-col gap-1">
        {ends.map(([key, price]) => (
          <li key={key} className="flex justify-between gap-2 text-sm">
            <span className="text-fg-2">
              {n(key)}{' '}
              <button
                type="button"
                className="text-link hover:underline"
                onClick={() => onPick(price.villageId)}
              >
                {nameOf(price.villageId)}
              </button>
            </span>
            <span className="tabular-nums">{formatPrice(price.sellPrice, locale)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
