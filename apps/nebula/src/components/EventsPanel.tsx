import { useDeferredValue, useState } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import { chosen, FAMILIES, tally, underWay, type Happening } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { inLanguage } from '~/lib/words';
import { useView } from '~/stores/view';
import { EventRow } from './EventRow';
import { EventSign } from './EventSign';
import { EventStrip } from './EventStrip';
import { LIST_PLACE, Panel } from './Panel';
import { PeriodPicker } from './PeriodPicker';
import { ScenarioBook } from './ScenarioBook';
import { WrittenMissions } from './WrittenMissions';

/** Rows shown, whatever the world lives through. */
const ROWS = 50;
/** What people prepare, beside what happens. */
const BOOKS = { scenarios: 'events.scenarios', written: 'written' } as const;
const PERIODS = [1, 3, 7, 14] as const;
/** Kinds told in the sentence; the others are in the list. */
const SAID = 3;

const NONE: readonly Mark[] = [];

/** What happens in the villages: now, then in the days to come. */
export function EventsPanel({
  eventful,
  villages = NONE,
}: {
  eventful: Eventful | null;
  villages?: readonly Mark[];
}) {
  const { n, locale } = useNebulaText();
  const { eventFamily, setEventFamily, setLayer, goTo } = useView();
  const [days, setDays] = useState<number>(PERIODS[1]);
  const [filter, setFilter] = useState('');
  const [book, setBook] = useState<'scenarios' | 'written' | null>(null);
  const wanted = useDeferredValue(filter.trim().toLowerCase());
  const now = eventful?.now ?? 0;
  const matches = ({ village, kind, subject }: Happening) =>
    [village, inLanguage(kind.name, locale), subject ? inLanguage(subject, locale) : '']
      .join(' ')
      .toLowerCase()
      .includes(wanted);
  const near = chosen(eventful?.events ?? [], eventFamily, now + days * 86_400);
  const events = wanted ? near.filter(matches) : near;
  const current = underWay(events, now);
  const shown = [...current, ...events.filter((e) => e.from > now)].slice(0, ROWS);
  const groups = [
    { title: n('events.now'), events: shown.slice(0, current.length) },
    { title: n('events.toCome'), events: shown.slice(current.length) },
  ].filter((g) => g.events.length > 0);
  // Only the families something can happen in.
  const families = FAMILIES.filter((f) => eventful?.kinds.some((k) => k.family === f));
  // The sentence is about everything, whatever the list is narrowed to.
  const counts = tally(underWay(eventful?.events ?? [], now));
  const said = !eventful
    ? n('events.reading')
    : eventful.failed
      ? n('events.unavailable')
      : counts.length
        ? n('events.rightNow', {
            events: [
              ...counts
                .slice(0, SAID)
                .map(({ kind, count }) => `${inLanguage(kind.name, locale)} × ${count}`),
              ...(counts.length > SAID
                ? [n('events.otherKinds', { count: counts.length - SAID })]
                : []),
            ].join(', '),
          })
        : n('events.quiet');
  if (book) {
    return (
      <Panel aria-label={n(`${BOOKS[book]}.title`)} className={LIST_PLACE}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{n(`${BOOKS[book]}.title`)}</h2>
          <Button variant="ghost" size="sm" onClick={() => setBook(null)}>
            {n('events.scenarios.back')}
          </Button>
        </div>
        {book === 'scenarios' ? (
          <ScenarioBook kinds={eventful?.kinds ?? []} villages={villages} eventful={eventful} />
        ) : (
          <WrittenMissions villages={villages} now={now} />
        )}
      </Panel>
    );
  }
  return (
    <Panel aria-label={n('events.title')} className={LIST_PLACE}>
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
        {families.map((family) => (
          <Button
            key={family}
            size="sm"
            variant={eventFamily === family ? 'secondary' : 'ghost'}
            aria-pressed={eventFamily === family}
            className="justify-start"
            onClick={() => setEventFamily(eventFamily === family ? null : family)}
          >
            <EventSign family={family} />
            {n(`events.families.${family}`)}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {(['scenarios', 'written'] as const).map((of) => (
          <Button key={of} variant="outline" size="sm" onClick={() => setBook(of)}>
            {n(`${BOOKS[of]}.title`)}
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
      {(wanted || near.length > 8) && (
        <Input
          type="search"
          value={filter}
          placeholder={n('events.filter')}
          aria-label={n('events.filter')}
          onChange={(event) => setFilter(event.target.value)}
        />
      )}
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
