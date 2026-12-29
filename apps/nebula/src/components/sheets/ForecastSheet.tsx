import { useState } from 'react';
import { ArrowLeftIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { ApiError } from '@/lib/api';
import { formatQuantity } from '@/lib/simulation';
import { useForecast, useSaveVillageSettings } from '~/hooks/useForecast';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import {
  changed,
  curvesOf,
  deliveryScale,
  LEVERS,
  NOTHING,
  outlook,
  PERIODS,
  pointAt,
  valueOf,
  type Curve,
  type Forecast,
  type Lever,
  type Unit,
} from '~/lib/forecast';
import { ConfirmButton } from '../ConfirmButton';
import { ForecastChart } from '../ForecastChart';
import { LeverSlider } from '../LeverSlider';
import { Sheet } from './Sheet';

const SHARE = [0, 1];
const WEEK = 7;

/** Try a village's settings and see its days to come, before anything is saved (ADR 0035). */
export function ForecastSheet({
  village,
  onBack,
}: {
  village: { id: string; name: string };
  onBack: () => void;
}) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const resources = useResources();
  const [days, setDays] = useState<number>(WEEK);
  const [trial, setTrial] = useState(NOTHING);
  const [all, setAll] = useState(false);
  const [hour, setHour] = useState<number | null>(null);
  const { data, isError } = useForecast(village.id, days, trial);
  const save = useSaveVillageSettings(village.id);

  const resource = (id: string) => resources.find((r) => r.id === id);
  const named = (id: string) => resource(id)?.label ?? id;
  const quantity = (id: string) => (value: number) =>
    `${formatQuantity(value, locale)} ${resource(id)?.unit ?? ''}`.trimEnd();
  const share = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(value);
  const inUnit = (unit: Unit) => (value: number) =>
    unit === 'share'
      ? share(value)
      : n(`forecast.units.${unit}`, { value: formatQuantity(value, locale) });
  const after = (hours: number) =>
    hours < 48 ? inUnit('hours')(Math.round(hours)) : inUnit('days')(Math.round(hours / 2.4) / 10);
  const formatOf = (curve: Curve) =>
    curve.kind === 'stock'
      ? quantity(curve.resourceId)
      : curve.kind === 'fund'
        ? inUnit('credits')
        : curve.kind === 'population'
          ? (value: number) => formatQuantity(value, locale)
          : share;
  const titleOf = (curve: Curve) =>
    curve.kind === 'stock' ? named(curve.resourceId) : n(`forecast.curves.${curve.kind}`);

  const said = (forecast: Forecast) => {
    const next = outlook(forecast);
    if (next.kind === 'runsOut')
      return n(forecast.paid ? 'forecast.runsOut' : 'forecast.runsOutUnpaid', {
        resource: named(next.resourceId),
        time: after(next.hour),
        activity: share(next.activity),
      });
    if (next.kind === 'hardship') return n('forecast.hardship', { share: share(next.share) });
    return n('forecast.steady', { count: forecast.days });
  };

  const lever = ({ key, unit, max, step }: Lever, forecast: Forecast) => {
    const today = forecast.levers[key];
    if (today === undefined) return null;
    return (
      <LeverSlider
        key={key}
        label={n(`forecast.levers.${key}`)}
        value={trial.settings[key] ?? today}
        today={today}
        max={max}
        step={step}
        format={inUnit(unit)}
        onChange={(value) =>
          setTrial({ ...trial, settings: changed(trial.settings, key, value, today) })
        }
      />
    );
  };

  const levers = LEVERS.filter((l) => all || l.main);
  const moved = LEVERS.filter((l) => trial.settings[l.key] !== undefined);
  const apply = async () => {
    try {
      await save.mutateAsync({ settings: trial.settings });
      setTrial({ ...trial, settings: {} });
      toast.success(n('forecast.saved', { village: village.name }));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : n('forecast.failed'));
    }
  };

  const end = data?.current.at(-1);
  const readHour = hour ?? end?.hour ?? 0;
  const read = data && pointAt(data.current, readHour);
  return (
    <Sheet
      wide
      kind={n('forecast.title')}
      title={village.name}
      sentence={isError ? n('forecast.unavailable') : data ? said(data) : n('forecast.working')}
      actions={
        <>
          <Button size="sm" variant="ghost" onClick={onBack}>
            <ArrowLeftIcon aria-hidden />
            {n('forecast.leave')}
          </Button>
          <div role="group" aria-label={n('forecast.period')} className="flex gap-1">
            {PERIODS.map((count) => (
              <Button
                key={count}
                size="sm"
                variant={count === days ? 'secondary' : 'ghost'}
                aria-pressed={count === days}
                onClick={() => setDays(count)}
              >
                {n('forecast.days', { count })}
              </Button>
            ))}
          </div>
        </>
      }
      footer={n('forecast.estimate')}
    >
      {data && read && (
        <>
          <section className="flex flex-col gap-3">
            <p className="flex justify-between gap-4 text-xs text-fg-3">
              <span className="flex gap-4">
                {data.tried && (
                  <>
                    <Key className="bg-fg-3" label={n('forecast.asToday')} />
                    <Key className="bg-link" label={n('forecast.asTried')} />
                  </>
                )}
              </span>
              <span>{n('forecast.in', { time: after(read.hour) })}</span>
            </p>
            <div className="grid grid-cols-2 gap-x-5 gap-y-3">
              {curvesOf(data).map((curve) => (
                <ForecastChart
                  key={curve.kind === 'stock' ? curve.resourceId : curve.kind}
                  title={titleOf(curve)}
                  current={data.current}
                  tried={data.tried}
                  value={(point) => valueOf(point, curve)}
                  format={formatOf(curve)}
                  bounds={curve.kind === 'activity' || curve.kind === 'hardship' ? SHARE : []}
                  hour={hour}
                  onHour={setHour}
                  read={{
                    current: read,
                    tried: (data.tried && pointAt(data.tried, readHour)) ?? null,
                  }}
                />
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-3 border-t pt-4">
            <h3 className="text-sm font-medium">{n('forecast.try')}</h3>
            {data.goods
              .filter((good) => good.ratePerHour < 0)
              .map((good) => (
                <LeverSlider
                  key={good.resourceId}
                  label={n('forecast.deliveries', { resource: named(good.resourceId) })}
                  value={trial.deliveries[good.resourceId] ?? 0}
                  today={0}
                  {...deliveryScale(good.ratePerHour)}
                  format={quantity(good.resourceId)}
                  onChange={(value) =>
                    setTrial({
                      ...trial,
                      deliveries: changed(trial.deliveries, good.resourceId, value, 0) as Record<
                        string,
                        number
                      >,
                    })
                  }
                />
              ))}
            {data.paid ? (
              <>
                <div className="grid grid-cols-2 gap-x-5 gap-y-3">
                  {levers.map((l) => lever(l, data))}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  aria-expanded={all}
                  onClick={() => setAll(!all)}
                >
                  {n(all ? 'forecast.fewer' : 'forecast.more')}
                </Button>
              </>
            ) : (
              <p className="text-sm text-fg-3">{n('forecast.unpaid')}</p>
            )}
            {moved.length > 0 && can('simulation.manage') && (
              <ConfirmButton
                label={n('forecast.apply', { village: village.name })}
                effect={n('forecast.applyEffect', {
                  village: village.name,
                  changes: moved
                    .map(
                      ({ key, unit }) =>
                        `${n(`forecast.levers.${key}`)} : ${inUnit(unit)(data.levers[key] ?? 0)} → ${inUnit(unit)(trial.settings[key] ?? 0)}`,
                    )
                    .join(' ; '),
                })}
                confirm={n('forecast.confirm')}
                cancel={n('forecast.cancel')}
                pending={save.isPending}
                onConfirm={() => void apply()}
              />
            )}
          </section>
        </>
      )}
    </Sheet>
  );
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={`h-0.5 w-4 rounded-full ${className}`} />
      {label}
    </span>
  );
}
