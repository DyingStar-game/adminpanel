import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { VillageStock } from '@dyingstar-admin/contracts/universesimulator';
import { RouteDialog } from '@/components/organisms/RouteDialog';
import { VillagePolicyDialog } from '@/components/organisms/VillagePolicyDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useResources } from '~/hooks/useResources';
import { formatQuantity } from '@/lib/simulation';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { compareHealth, needHealth, type Mark } from '~/lib/marks';
import { momentText } from '~/lib/words';
import { useView } from '~/stores/view';
import { PowerChain } from '../PowerChain';
import { SendDelivery } from '../SendDelivery';
import { ForecastSheet } from './ForecastSheet';
import { LifeSheet } from './LifeSheet';
import { PastSheet } from './PastSheet';
import { Sheet } from './Sheet';
import { StockGauge } from './StockGauge';
import { VillageDoings } from './VillageDoings';

/** Stocks shown at once; the panel's screen has the rest. */
const STOCKS = 6;

/** A village: what it lacks, in one sentence, and what to do about it. */
export function VillageSheet({
  mark,
  where,
  world,
  events,
  weather,
}: {
  mark: Mark;
  where: string;
  world: World;
  /** What it lives through. */
  events?: ReactNode;
  /** The weather over it, where there is one. */
  weather?: ReactNode;
}) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const goTo = useView((s) => s.goTo);
  const follow = useView((s) => s.follow);
  const village = world.network?.villages.find((v) => v.id === mark.id);
  const resources = useResources(!!village);
  const [adjusting, setAdjusting] = useState<VillageStock | null>(null);
  const [supplying, setSupplying] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [over, setOver] = useState<'past' | 'future' | 'life' | null>(null);
  const title = mark.name ?? n('kinds.village');
  const governed = (
    <PowerChain
      chain={world.hierarchy.chain(world.communes.get(mark.id))}
      label={n('village.governedBy')}
    />
  );
  if (!village) {
    // Who only tells its story reads neither its stocks nor its people: its events are enough.
    const reads = can('simulation.view');
    return (
      <Sheet
        kind={n('kinds.village')}
        title={title}
        sentence={n(reads ? 'village.notSimulated' : 'village.story')}
        footer={where}
        actions={
          <Button size="sm" variant="outline" asChild>
            <Link to="/items/$uuid" params={{ uuid: mark.id }}>
              {n('object.page')}
            </Link>
          </Button>
        }
      >
        {governed}
        {!reads && events}
        {weather}
      </Sheet>
    );
  }
  const back = () => setOver(null);
  if (over === 'future') return <ForecastSheet village={village} onBack={back} />;
  if (over === 'life') return <LifeSheet village={village} onBack={back} />;
  // Its curves are read against what it needs today.
  const today = world.now?.villages.find((v) => v.id === village.id);
  if (over === 'past') return <PastSheet village={today ?? village} onBack={back} />;
  const resource = (id: string) =>
    resources.find((r) => r.id === id) ?? { id, name: id, label: id, unit: '' };
  const stocks = [...village.stocks].sort((a, b) => compareHealth(needHealth(a), needHealth(b)));
  const short = (health: 'empty' | 'below') =>
    stocks
      .filter((s) => needHealth(s) === health)
      .map((s) => resource(s.resourceId).label)
      .join(', ');
  const state = short('empty')
    ? n('village.empty', { resources: short('empty') })
    : short('below')
      ? n('village.below', { resources: short('below') })
      : n(stocks.length || !world.then ? 'village.allGood' : 'past.nothing');
  const sentence = world.then ? `${momentText(world.then, locale)}. ${state}` : state;
  const routes = (world.network?.routes ?? []).filter(
    (r) => r.active && (r.fromVillageId === village.id || r.toVillageId === village.id),
  );
  const incoming = (world.network?.activeLegs ?? []).filter((l) => l.toVillageId === village.id);
  // Nothing is changed from the past.
  const manages = can('simulation.manage') && !world.then;
  const names = new Map(world.network?.villages.map((v) => [v.id, v.name]));
  return (
    <>
      <Sheet
        kind={n('kinds.village')}
        title={title}
        sentence={sentence}
        figures={[
          // Not counted yet, back then: left out rather than said to be nobody.
          ...(village.population || !world.then
            ? [{ value: formatQuantity(village.population, locale), label: n('village.people') }]
            : []),
          { value: routes.length, label: n('village.routes') },
          ...(world.then ? [] : [{ value: incoming.length, label: n('village.incoming') }]),
        ]}
        actions={
          <>
            <Button size="sm" onClick={() => setOver('future')}>
              {n('village.foresee')}
            </Button>
            {!world.then && (
              <Button size="sm" variant="outline" onClick={() => setOver('life')}>
                {n('folk.title')}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setOver('past')}>
              {n('past.title')}
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/simulation" search={{ tab: 'network', village: village.id }}>
                {n('village.settings')}
              </Link>
            </Button>
            {manages && (
              <Button size="sm" variant="outline" onClick={() => setSupplying(!supplying)}>
                {n('delivery.here')}
              </Button>
            )}
            {manages && (
              <Button size="sm" variant="outline" onClick={() => setConnecting(true)}>
                {n('village.connect')}
              </Button>
            )}
          </>
        }
        footer={where}
      >
        {supplying && (
          <SendDelivery world={world} to={village.id} onDone={() => setSupplying(false)} />
        )}
        <section className="flex flex-col gap-4">
          <h3 className="text-sm font-medium">{n('village.stocks')}</h3>
          {stocks.length === 0 && (
            <p className="text-sm text-fg-3">
              {n(world.then ? 'past.nothing' : 'village.noStock')}
            </p>
          )}
          {stocks.slice(0, STOCKS).map((stock) => (
            <StockGauge
              key={stock.resourceId}
              stock={stock}
              name={resource(stock.resourceId).label}
              unit={resource(stock.resourceId).unit}
              onFollow={() => follow(stock.resourceId)}
              onAdjust={manages ? () => setAdjusting(stock) : undefined}
            />
          ))}
        </section>
        {events}
        {weather}
        {!world.then && can('social.moderate') && <VillageDoings id={village.id} />}
        {governed}
        {routes.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {routes.map((route) => {
              const other =
                route.fromVillageId === village.id ? route.toVillageId : route.fromVillageId;
              return (
                <li key={route.id}>
                  <button
                    type="button"
                    className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-fg-2 hover:border-link hover:text-link"
                    onClick={() => goTo({ kind: 'village', id: other })}
                  >
                    {names.get(other) ?? other}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
      {adjusting && (
        <VillagePolicyDialog
          village={{ id: village.id, name: village.name }}
          resource={resource(adjusting.resourceId)}
          policy={
            adjusting.minThreshold != null && adjusting.targetLevel != null
              ? {
                  villageId: village.id,
                  resourceId: adjusting.resourceId,
                  minThreshold: adjusting.minThreshold,
                  targetLevel: adjusting.targetLevel,
                }
              : null
          }
          onClose={() => setAdjusting(null)}
        />
      )}
      {connecting && (
        <RouteDialog
          villages={[...names].map(([id, name]) => ({ id, name }))}
          initial={{ fromVillageId: village.id }}
          onClose={() => setConnecting(false)}
        />
      )}
    </>
  );
}
