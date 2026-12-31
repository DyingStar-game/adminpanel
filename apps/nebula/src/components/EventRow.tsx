import { useNebulaText, type NebulaText } from '~/i18n';
import type { Happening } from '~/lib/events';
import { hoursText, inLanguage, momentText } from '~/lib/words';
import { EventSign } from './EventSign';

const HOUR = 3600;

function whenOf(n: NebulaText, { from, to }: Happening, now: number, locale: string) {
  const time = hoursText(n, Math.abs(from - now) / HOUR, locale);
  if (from > now) return n('events.in', { time });
  return to === null
    ? n('events.since', { time })
    : n('events.for', { time: hoursText(n, (to - now) / HOUR, locale) });
}

/** One event: what, where when it is not known, and in how long. */
export function EventRow({
  event,
  now,
  onPick,
}: {
  event: Happening;
  now: number;
  /** Goes to its village; the village is then named. */
  onPick?: () => void;
}) {
  const { n, locale } = useNebulaText();
  const kind = inLanguage(event.kind.name, locale);
  const what = event.subject
    ? n('events.about', { kind, subject: inLanguage(event.subject, locale) })
    : kind;
  const name = event.planned ? `${what} · ${event.run?.name ?? n('events.planned')}` : what;
  const row = (
    <>
      <EventSign family={event.kind.family} />
      <span className="min-w-0 flex-1">
        {onPick && <span className="block truncate">{event.village}</span>}
        <span className={onPick ? 'block truncate text-xs text-fg-2' : 'block truncate'}>
          {name}
        </span>
      </span>
      <span className="shrink-0 text-xs text-fg-3">{whenOf(n, event, now, locale)}</span>
    </>
  );
  const look = 'flex w-full items-center gap-2.5 text-left text-sm';
  const title = `${name} · ${momentText(new Date(event.from * 1000).toISOString(), locale)}`;
  return onPick ? (
    <button
      type="button"
      title={title}
      onClick={onPick}
      className={`${look} rounded-md px-2 py-1.5 hover:bg-white/5`}
    >
      {row}
    </button>
  ) : (
    <div title={title} className={look}>
      {row}
    </div>
  );
}
