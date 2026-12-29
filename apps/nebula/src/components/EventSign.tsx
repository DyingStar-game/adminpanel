import { EVENT_SIGNS, type EventKind } from '~/lib/events';

/** The sign of a kind of event, as on the map; its name is always beside it. */
export function EventSign({ kind }: { kind: EventKind }) {
  const { color, path } = EVENT_SIGNS[kind];
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}
