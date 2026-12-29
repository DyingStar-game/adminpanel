import { useNebulaText } from '~/i18n';
import { EVENT_SIGNS, FORESEEN, spread, type Happening } from '~/lib/events';
import { momentText } from '~/lib/words';
import { EventSign } from './EventSign';

const SLOTS = 28;
const HEIGHT = 22;
const GAP = 0.2;

/** The days to come at a glance: how many villages live through each kind of event, and when. */
export function EventStrip({
  events,
  now,
  days,
}: {
  events: readonly Happening[];
  now: number;
  days: number;
}) {
  const { n, locale } = useNebulaText();
  const until = now + days * 86_400;
  const kinds = FORESEEN.filter((kind) => events.some((e) => e.kind === kind));
  if (kinds.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {kinds.map((kind) => {
        const counts = spread(events, kind, now, until, SLOTS);
        const most = Math.max(1, ...counts);
        return (
          <div key={kind} className="flex items-end gap-2">
            <EventSign kind={kind} />
            <svg
              role="img"
              aria-label={n('events.most', { kind: n(`events.kinds.${kind}`), count: most })}
              viewBox={`0 0 ${SLOTS} ${HEIGHT}`}
              preserveAspectRatio="none"
              className="h-[22px] min-w-0 flex-1 border-b"
            >
              {counts.map((count, i) => {
                const at = now + ((until - now) * i) / SLOTS;
                return (
                  <rect
                    key={i}
                    x={i}
                    width={1 - GAP}
                    y={HEIGHT * (1 - count / most)}
                    height={(HEIGHT * count) / most}
                    fill={EVENT_SIGNS[kind].color}
                  >
                    <title>{`${momentText(new Date(at * 1000).toISOString(), locale)} · ${n('events.villages', { count })}`}</title>
                  </rect>
                );
              })}
            </svg>
          </div>
        );
      })}
      <p className="ml-6 flex justify-between text-xs text-fg-3">
        <span>{n('events.now')}</span>
        <span>{n('events.in', { time: n('forecast.days', { count: days }) })}</span>
      </p>
    </div>
  );
}
