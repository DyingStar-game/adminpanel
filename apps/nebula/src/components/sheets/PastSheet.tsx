import { useMemo, useState } from 'react';
import { ArrowLeftIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatQuantity } from '@/lib/simulation';
import { usePast } from '~/hooks/usePast';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import type { NetworkVillage } from '~/lib/marks';
import { longestDry, PAST_PERIODS, pastCurves } from '~/lib/past';
import { pointAt } from '~/lib/points';
import { hoursText, momentText } from '~/lib/words';
import { PeriodPicker } from '../PeriodPicker';
import { TimeChart } from '../TimeChart';
import { Sheet } from './Sheet';

const WEEK = 7;
const HOUR_MS = 3_600_000;

/** What a village held, and how many lived there, over the last days. */
export function PastSheet({ village, onBack }: { village: NetworkVillage; onBack: () => void }) {
  const { n, locale } = useNebulaText();
  const resources = useResources();
  const [days, setDays] = useState<number>(WEEK);
  const [hour, setHour] = useState<number | null>(null);
  const { data: past, isError } = usePast(days, village.id);
  const curves = useMemo(() => (past ? pastCurves(village, past) : []), [village, past]);
  const resource = (id: string) => resources.find((r) => r.id === id);
  const named = (id: string) => resource(id)?.label ?? id;
  const end = past?.times.at(-1);

  const said = () => {
    if (isError) return n('past.unavailable');
    if (!past) return n('past.reading');
    if (curves.length === 0) return n('past.nothing');
    const dry = longestDry(curves, past);
    return dry
      ? n('past.dry', {
          resource: named(dry.resourceId),
          time: hoursText(n, dry.hours, locale),
        })
      : n('past.neverDry');
  };
  return (
    <Sheet
      wide
      kind={n('past.title')}
      title={village.name}
      sentence={said()}
      actions={
        <>
          <Button size="sm" variant="ghost" onClick={onBack}>
            <ArrowLeftIcon aria-hidden />
            {n('forecast.leave')}
          </Button>
          <PeriodPicker
            label={n('past.period')}
            periods={PAST_PERIODS}
            value={days}
            onChange={setDays}
          />
        </>
      }
      footer={n('past.source')}
    >
      {end && curves.length > 0 && (
        <section className="flex flex-col gap-3">
          <p className="text-right text-xs text-fg-3">
            {momentText(new Date(Date.parse(end) + (hour ?? 0) * HOUR_MS).toISOString(), locale)}
          </p>
          <div className="grid grid-cols-2 gap-x-5 gap-y-3">
            {curves.map(({ resourceId, points }) => {
              const read = pointAt(points, hour ?? 0);
              if (!read) return null;
              return (
                <TimeChart
                  key={resourceId ?? 'population'}
                  title={resourceId ? named(resourceId) : n('forecast.curves.population')}
                  current={points}
                  value={(p) => p.value}
                  format={(value) =>
                    `${formatQuantity(value, locale)} ${(resourceId && resource(resourceId)?.unit) || ''}`.trimEnd()
                  }
                  hour={hour}
                  onHour={setHour}
                  read={{ current: read }}
                />
              );
            })}
          </div>
        </section>
      )}
    </Sheet>
  );
}
