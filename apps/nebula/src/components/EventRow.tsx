import { useNebulaText, type NebulaText } from '~/i18n';
import type { Happening } from '~/lib/events';
import { hoursText, momentText, readable } from '~/lib/words';
import { EventSign } from './EventSign';

const HOUR = 3600;
const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

/** `short`: beside a village's name there is only room for the machine; the sign says the rest. */
function nameOf(n: NebulaText, { kind, machine }: Happening, locale: string, short: boolean) {
  if (!machine) return n(`events.kinds.${kind}`);
  const name = locale.startsWith('fr') ? machine.fr : machine.en;
  return short ? readable(name) : n('events.broken', { machine: name });
}

function whenOf(n: NebulaText, { kind, from, to }: Happening, now: number, locale: string) {
  const time = hoursText(n, Math.abs(from - now) / HOUR, locale);
  if (from > now) return n('events.in', { time });
  if (to === null) return n('events.since', { time });
  // How long the others last is a matter of minutes: they are there.
  return kind === 'inspection'
    ? n('events.for', { time: hoursText(n, (to - now) / HOUR, locale) })
    : n('events.there');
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
  const what = (
    <>
      <EventSign kind={event.kind} />
      <span className="min-w-0 flex-1 truncate">
        {onPick && <span className="mr-2">{event.village}</span>}
        <span className={onPick ? 'text-fg-2' : ''}>{nameOf(n, event, locale, !!onPick)}</span>
      </span>
      <span className="shrink-0 text-xs text-fg-3">{whenOf(n, event, now, locale)}</span>
    </>
  );
  const row = 'flex w-full items-center gap-2.5 text-left text-sm';
  const moment = `${nameOf(n, event, locale, false)} · ${momentText(iso(event.from), locale)}`;
  return onPick ? (
    <button
      type="button"
      title={moment}
      onClick={onPick}
      className={`${row} rounded-md px-2 py-1.5 hover:bg-white/5`}
    >
      {what}
    </button>
  ) : (
    <div title={moment} className={row}>
      {what}
    </div>
  );
}
