import { FAMILY_SIGNS, type Family } from '~/lib/events';

/** The sign of a family of events, as on the map; its name is always beside it. */
export function EventSign({ family }: { family: Family }) {
  const { color, path } = FAMILY_SIGNS[family];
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
