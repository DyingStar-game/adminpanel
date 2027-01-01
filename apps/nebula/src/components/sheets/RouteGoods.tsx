import { useTranslation } from 'react-i18next';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import type { Network } from '~/lib/marks';
import { useView } from '~/stores/view';

/** The biggest ones; the others are counted. */
const ROWS = 8;

interface RouteGoodsProps {
  legs: Network['activeLegs'];
  name: (villageId: string) => string;
}

/** What travels along a route now: what, how much, which way, how far along. Each opens its order. */
export function RouteGoods({ legs, name }: RouteGoodsProps) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const select = useView((s) => s.select);
  const resources = useResources();
  const shown = [...legs].sort((a, b) => b.quantity - a.quantity).slice(0, ROWS);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('route.goods')}</h3>
      {legs.length === 0 && <p className="text-sm text-fg-2">{n('route.nothing')}</p>}
      <ul className="flex flex-col gap-1">
        {shown.map((leg) => {
          const resource = resources.find((r) => r.id === leg.resourceId);
          return (
            <li key={leg.legId}>
              <button
                type="button"
                className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5"
                onClick={() => select({ kind: 'order', id: leg.orderId })}
              >
                <span className="flex justify-between gap-2">
                  <span className="truncate">{resource?.label ?? '…'}</span>
                  <span className="shrink-0 tabular-nums">
                    {leg.quantity.toLocaleString(locale)} {resource?.unit}
                  </span>
                </span>
                <span className="flex justify-between gap-2 text-xs text-fg-2">
                  <span className="truncate">
                    {name(leg.fromVillageId ?? '')} → {name(leg.toVillageId)}
                  </span>
                  <span className="shrink-0">
                    {t(`simulation.orders.legStatuses.${leg.status}`)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {legs.length > ROWS && (
        <p className="text-xs text-fg-3">{n('route.more', { count: legs.length - ROWS })}</p>
      )}
      <p className="text-xs text-fg-3">{n('route.drawn')}</p>
    </section>
  );
}
