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
import { useView } from '~/stores/view';
import { PowerChain } from '../PowerChain';
import { ForecastSheet } from './ForecastSheet';
import { Sheet } from './Sheet';
import { StockGauge } from './StockGauge';

/** Stocks shown at once; the panel's screen has the rest. */
const STOCKS = 6;

/** A village: what it lacks, in one sentence, and what to do about it. */
export function VillageSheet({
  mark,
  where,
  world,
  weather,
}: {
  mark: Mark;
  where: string;
  world: World;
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
  const [connecting, setConnecting] = useState(false);
  const [foreseeing, setForeseeing] = useState(false);
  const title = mark.name ?? n('kinds.village');
  const governed = (
    <PowerChain
      chain={world.hierarchy.chain(world.communes.get(mark.id))}
      label={n('village.governedBy')}
    />
  );
  if (!village) {
    return (
      <Sheet
        kind={n('kinds.village')}
        title={title}
        sentence={n('village.notSimulated')}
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
        {weather}
      </Sheet>
    );
  }
  if (foreseeing) return <ForecastSheet village={village} onBack={() => setForeseeing(false)} />;
  const resource = (id: string) =>
    resources.find((r) => r.id === id) ?? { id, name: id, label: id, unit: '' };
  const stocks = [...village.stocks].sort((a, b) => compareHealth(needHealth(a), needHealth(b)));
  const short = (health: 'empty' | 'below') =>
    stocks
      .filter((s) => needHealth(s) === health)
      .map((s) => resource(s.resourceId).label)
      .join(', ');
  const sentence = short('empty')
    ? n('village.empty', { resources: short('empty') })
    : short('below')
      ? n('village.below', { resources: short('below') })
      : n('village.allGood');
  const routes = (world.network?.routes ?? []).filter(
    (r) => r.active && (r.fromVillageId === village.id || r.toVillageId === village.id),
  );
  const incoming = (world.network?.activeLegs ?? []).filter((l) => l.toVillageId === village.id);
  const manages = can('simulation.manage');
  const names = new Map(world.network?.villages.map((v) => [v.id, v.name]));
  return (
    <>
      <Sheet
        kind={n('kinds.village')}
        title={title}
        sentence={sentence}
        figures={[
          { value: formatQuantity(village.population, locale), label: n('village.people') },
          { value: routes.length, label: n('village.routes') },
          { value: incoming.length, label: n('village.incoming') },
        ]}
        actions={
          <>
            <Button size="sm" onClick={() => setForeseeing(true)}>
              {n('village.foresee')}
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/simulation" search={{ tab: 'network', village: village.id }}>
                {n('village.settings')}
              </Link>
            </Button>
            {manages && (
              <Button size="sm" variant="outline" onClick={() => setConnecting(true)}>
                {n('village.connect')}
              </Button>
            )}
          </>
        }
        footer={where}
      >
        <section className="flex flex-col gap-4">
          <h3 className="text-sm font-medium">{n('village.stocks')}</h3>
          {stocks.length === 0 && <p className="text-sm text-fg-3">{n('village.noStock')}</p>}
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
        {weather}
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
