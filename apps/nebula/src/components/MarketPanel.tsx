import type { MarketTrade } from '@dyingstar-admin/contracts/market';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { formatAmount } from '@/lib/economy';
import { formatPrice, formatQuantity } from '@/lib/simulation';
import { useAccess } from '~/hooks/useAccess';
import { useMarket, useSettleTrade } from '~/hooks/useCommerce';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import { ago, readable } from '~/lib/words';
import { ListPanel } from './ListPanel';

const LAST = 5;

/** Where players and corporations trade: what is offered and asked, and the trades that jammed. */
export function MarketPanel() {
  const { n, locale } = useNebulaText();
  const simulated = useAccess()({
    service: 'universesimulator',
    permission: 'simulation.view',
  });
  const settles = useCan()('market.settle');
  const names = new Map(useResources(simulated).map((r) => [r.inventoryGoodType, r.label]));
  const { data, isError } = useMarket();
  const settle = useSettleTrade();
  const nameOf = (good: string, given?: string | null) =>
    names.get(good) ?? given ?? readable(good);
  const goods = data?.goods.filter((g) => g.selling > 0 || g.buying > 0) ?? [];
  const what = (trade: MarketTrade) =>
    `${formatQuantity(trade.quantity, locale)} ${nameOf(trade.goodType)} · ${formatAmount(trade.totalPrice, trade.currency, locale)}`;
  return (
    <ListPanel title={n('tools.market')}>
      {isError && <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>}
      {data && (
        <div className="-mr-2 flex min-h-0 flex-col gap-4 overflow-y-auto pr-2">
          {data.stuck.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-amber-400">
                {n('market.stuck', { count: data.stuckTotal })}
              </h3>
              <ul className="flex flex-col gap-2">
                {data.stuck.map((trade) => (
                  <li key={trade.id} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1">
                      {what(trade)}
                      <span className="block text-xs text-fg-3">
                        {n(trade.goodsMoved ? 'market.noMoney' : 'market.noGoods')} ·{' '}
                        {ago(trade.createdAt, locale)}
                      </span>
                    </span>
                    {settles && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={settle.isPending}
                        onClick={() => settle.mutate(trade.id)}
                      >
                        {n('market.retry')}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {(settle.isError || settle.data?.status === 'pending') && (
                <p role="alert" className="text-sm text-destructive">
                  {n('market.failed')}
                </p>
              )}
            </section>
          )}
          {goods.length === 0 ? (
            <p className="text-sm text-fg-2">{n('market.empty')}</p>
          ) : (
            <ul aria-label={n('market.goods')} className="flex flex-col gap-2.5">
              {goods.map((g) => (
                <li key={g.goodType} className="text-sm">
                  {nameOf(g.goodType, g.name)}
                  <span className="block text-xs text-fg-2">
                    {[
                      g.cheapest !== null &&
                        n('market.offered', {
                          quantity: `${formatQuantity(g.selling, locale)} ${g.unit ?? ''}`.trim(),
                          price: formatPrice(g.cheapest, locale),
                        }),
                      g.dearest !== null &&
                        n('market.asked', {
                          quantity: `${formatQuantity(g.buying, locale)} ${g.unit ?? ''}`.trim(),
                          price: formatPrice(g.dearest, locale),
                        }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {data.last.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{n('market.last')}</h3>
              <ul className="flex flex-col gap-1.5">
                {data.last.slice(0, LAST).map((trade) => (
                  <li key={trade.id} className="text-sm">
                    {what(trade)}
                    <span className="block text-xs text-fg-3">{ago(trade.createdAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!data.complete && <p className="text-xs text-fg-3">{n('market.partial')}</p>}
        </div>
      )}
    </ListPanel>
  );
}
