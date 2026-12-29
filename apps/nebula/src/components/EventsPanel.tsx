import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import { chosen, EVENT_KINDS } from '~/lib/events';
import { useView } from '~/stores/view';
import { EventRow } from './EventRow';
import { EventSign } from './EventSign';
import { EventStrip } from './EventStrip';
import { Panel } from './Panel';
import { PeriodPicker } from './PeriodPicker';

/** Rows shown, whatever the world lives through. */
const ROWS = 50;
const PERIODS = [1, 3, 7, 14] as const;

/** What happens in the villages: now, then in the days to come. */
export function EventsPanel({ eventful }: { eventful: Eventful | null }) {
  const { n } = useNebulaText();
  const { eventKind, setEventKind, setLayer, goTo } = useView();
  const [days, setDays] = useState<number>(PERIODS[1]);
  const now = eventful?.now ?? 0;
  const all = chosen(eventful?.events ?? [], null, now + days * 86_400);
  const events = eventKind ? all.filter((e) => e.kind === eventKind) : all;
  // Under way, what is soon over comes before what waits for someone.
  const under = EVENT_KINDS.flatMap((k) => events.filter((e) => e.kind === k && e.from <= now));
  const shown = [...under, ...events.filter((e) => e.from > now)].slice(0, ROWS);
  const groups = [
    { title: n('events.now'), events: shown.filter((e) => e.from <= now) },
    { title: n('events.toCome'), events: shown.filter((e) => e.from > now) },
  ].filter((g) => g.events.length > 0);
  const counts = EVENT_KINDS.flatMap((kind) => {
    const count = all.filter((e) => e.kind === kind && e.from <= now).length;
    return count ? [n(`events.count.${kind}`, { count })] : [];
  });
  const said = !eventful
    ? n('events.reading')
    : eventful.failed
      ? n('events.unavailable')
      : counts.length
        ? n('events.rightNow', { events: counts.join(', ') })
        : n('events.quiet');
  return (
    <Panel
      aria-label={n('events.title')}
      className="top-20 bottom-24 left-5 flex h-fit max-h-[calc(100dvh-11rem)] w-80 flex-col gap-3 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{n('events.title')}</h2>
          <p role="status" className="text-sm text-fg-2">
            {said}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('events.close')}
          title={n('events.close')}
          onClick={() => setLayer(null)}
        >
          <XIcon />
        </Button>
      </div>
      <div role="group" aria-label={n('events.which')} className="grid grid-cols-2 gap-1">
        {EVENT_KINDS.map((kind) => (
          <Button
            key={kind}
            size="sm"
            variant={eventKind === kind ? 'secondary' : 'ghost'}
            aria-pressed={eventKind === kind}
            className="justify-start"
            onClick={() => setEventKind(eventKind === kind ? null : kind)}
          >
            <EventSign kind={kind} />
            {n(`events.kinds.${kind}`)}
          </Button>
        ))}
      </div>
      <PeriodPicker
        label={n('forecast.period')}
        periods={PERIODS}
        value={days}
        onChange={setDays}
      />
      {eventful && <EventStrip events={events} now={now} days={days} />}
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto">
        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="px-2 pt-2 pb-1 text-xs text-fg-3">{group.title}</h3>
            <ul>
              {group.events.map((event) => (
                <li key={event.id}>
                  <EventRow
                    event={event}
                    now={now}
                    onPick={() => goTo({ kind: 'village', id: event.villageId })}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {events.length > ROWS && (
        <p className="text-xs text-fg-3">
          {n('events.shown', { shown: ROWS, total: events.length })}
        </p>
      )}
      <p className="text-xs text-fg-3">{n('events.onMap')}</p>
    </Panel>
  );
}
