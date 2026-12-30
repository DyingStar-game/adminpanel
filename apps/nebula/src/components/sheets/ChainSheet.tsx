import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useMineralSources } from '@/hooks/useSimulation';
import { cn } from '@/lib/cn';
import { formatAutonomy, formatQuantity, HEALTH_COLORS } from '@/lib/simulation';
import { useResources } from '~/hooks/useResources';
import type { World } from '~/hooks/useWorld';
import { useNebulaText, type NebulaKey } from '~/i18n';
import { buildChain, buildFlow, STEPS, type Chain, type Shortage, type Step } from '~/lib/chain';
import { needHealth, type Network } from '~/lib/marks';
import { useView } from '~/stores/view';
import { FlowDiagram } from '../FlowDiagram';
import { ManyThresholds } from './ManyThresholds';
import { ResourcePrices } from './ResourcePrices';
import { Sheet } from './Sheet';

/** Villages explained at once: the rest is counted. */
const ROWS = 50;

/** A resource, from the ground to who uses it: where it jams, who lacks it, and why. */
export function ChainSheet({ id, world }: { id: string; world: World }) {
  const sources = useMineralSources();
  const { network } = world;
  // The causes are found in what is on the road, which is not written down.
  if (world.then) return <Waiting said="past.noCause" />;
  // Without the mines every cause would be a guess: nothing is said before they are read.
  if (!network || !sources.data)
    return <Waiting said={sources.isError ? 'chain.failed' : undefined} />;
  return <Loaded id={id} network={network} sources={sources.data.items} />;
}

function Waiting({ said }: { said: NebulaKey | undefined }) {
  const { n } = useNebulaText();
  return (
    <Sheet kind={n('kinds.resource')} title={n('chain.title')} sentence={said ? n(said) : '…'} />
  );
}

interface LoadedProps {
  id: string;
  network: Network;
  sources: Parameters<typeof buildChain>[1];
}

function Loaded({ id, network, sources }: LoadedProps) {
  const { n, locale } = useNebulaText();
  const { goTo, follow, openDesk } = useView.getState();
  const can = useCan();
  const [setting, setSetting] = useState(false);
  const resources = useResources();
  const resource = resources.find((r) => r.id === id);
  const input = resources.find((r) => r.code === resource?.refinedFrom);
  const products = resources.filter((r) => resource && r.refinedFrom === resource.code);
  const chain = useMemo(
    () => buildChain(network, sources, id, input?.id),
    [network, sources, id, input?.id],
  );
  const flow = useMemo(() => buildFlow(network, id), [network, id]);
  const names = useMemo(() => new Map(network.villages.map((v) => [v.id, v.name])), [network]);
  const amount = (value: number) =>
    `${formatQuantity(value, locale)} ${resource?.unit ?? ''}`.trimEnd();
  const pick = (villageId: string) => goTo({ kind: 'village', id: villageId });

  const why = ({ cause, from, ordered }: Shortage) =>
    n(`chain.causes.${cause}`, {
      name: from?.name ?? '',
      quantity: amount(ordered),
      input: input?.label ?? '',
    });
  const { jam } = chain;
  return (
    <Sheet
      wide
      kind={n(`nature.${resource?.nature ?? 'other'}`)}
      title={resource?.label ?? id}
      sentence={
        jam
          ? `${n('chain.short', { count: chain.used.short })} ${n(`chain.jams.${jam.cause}`, { count: jam.count, input: input?.label ?? '' })}`
          : n('chain.flowing')
      }
      actions={
        <>
          <Button size="sm" onClick={() => openDesk('orders')}>
            {n('chain.orders')}
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/simulation" search={{ tab: 'prices' }}>
              {n('tools.prices')}
            </Link>
          </Button>
          {resource && can('simulation.manage') && (
            <Button size="sm" variant="outline" onClick={() => setSetting(!setting)}>
              {n('thresholds.title')}
            </Button>
          )}
        </>
      }
    >
      {setting && resource && (
        <ManyThresholds resource={resource} network={network} onClose={() => setSetting(false)} />
      )}
      {(input || products.length > 0) && (
        <p className="text-sm text-fg-2">
          {n(input ? 'chain.madeFrom' : 'chain.makes')}{' '}
          {(input ? [input] : products).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => follow(r.id)}
              className="mr-2 text-link hover:underline"
            >
              {r.label}
            </button>
          ))}
        </p>
      )}
      <Steps chain={chain} amount={amount} input={input?.label} />
      {flow.total > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{n('chain.flow')}</h3>
          <FlowDiagram flow={flow} nameOf={(v) => names.get(v) ?? v} onPick={pick} />
        </section>
      )}
      <ResourcePrices
        resource={id}
        label={resource?.label ?? id}
        nameOf={(v) => names.get(v) ?? '…'}
        onPick={pick}
      />
      {chain.shortages.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">{n('chain.who')}</h3>
          <ul className="-mx-2">
            {chain.shortages.slice(0, ROWS).map((shortage) => (
              <li key={shortage.village.id}>
                <button
                  type="button"
                  onClick={() => pick(shortage.village.id)}
                  className="flex w-full items-baseline gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5"
                >
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: HEALTH_COLORS[needHealth(shortage.stock)] }}
                  />
                  <span className="w-20 shrink-0 truncate">{shortage.village.name}</span>
                  <span className="min-w-0 flex-1 text-xs text-fg-2">{why(shortage)}</span>
                  <span className="shrink-0 text-xs text-fg-3">
                    {shortage.stock.available <= 0
                      ? n('health.empty')
                      : shortage.stock.autonomyHours != null
                        ? n('village.lasts', {
                            time: formatAutonomy(shortage.stock.autonomyHours, locale),
                          })
                        : amount(shortage.stock.available)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {chain.shortages.length > ROWS && (
            <p className="text-xs text-fg-3">
              {n('chain.others', { count: chain.shortages.length - ROWS })}
            </p>
          )}
        </section>
      )}
    </Sheet>
  );
}

/** Ground, stocks, carriage, use: the one where it jams stands out, in words too. */
function Steps({
  chain,
  amount,
  input,
}: {
  chain: Chain;
  amount: (value: number) => string;
  input: string | undefined;
}) {
  const { n, locale } = useNebulaText();
  const { dug, made, stored, carried, used } = chain;
  // Water is not dug, ore is not made: a step that does not exist is not shown.
  const steps = STEPS.filter((step) => (step === 'dug' ? dug.places > 0 : step !== 'made' || made));
  const says: Record<Step, { value: string; note: string }> = {
    dug: {
      value: formatQuantity(dug.places, locale),
      note: dug.dry ? n('chain.dry', { count: dug.dry }) : n('chain.dug', { count: dug.places }),
    },
    made: {
      value: formatQuantity(made?.places ?? 0, locale),
      note: n('chain.refineries', { count: made?.places ?? 0 }),
    },
    stored: {
      value: amount(stored.available),
      note: n('chain.spare', { quantity: amount(stored.spare) }),
    },
    carried: {
      value: amount(carried.offered + carried.held),
      note: n('chain.legs', { count: carried.legs }),
    },
    used: {
      value: `${amount(used.perHour)}/h`,
      note: n('chain.users', { count: used.villages }),
    },
  };
  return (
    <ol className="grid auto-cols-fr grid-flow-col gap-2">
      {steps.map((step) => {
        const jammed = chain.jam?.step === step;
        return (
          <li
            key={step}
            className={cn(
              'flex flex-col gap-0.5 rounded-lg border px-2 py-2',
              jammed ? 'border-amber-500 bg-white/5' : 'border-line-strong',
            )}
          >
            <span className="text-xs text-fg-2">
              {step === 'dug' && input ? n('chain.dugInput') : n(`chain.steps.${step}`)}
            </span>
            <span className="text-sm font-semibold tabular-nums">{says[step].value}</span>
            <span className="text-xs text-fg-3">{says[step].note}</span>
            {jammed && <span className="text-xs text-amber-400">{n('chain.here')}</span>}
          </li>
        );
      })}
    </ol>
  );
}
