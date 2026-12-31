import type { ReactNode } from 'react';

/** One thing waiting: what it is, what is to know of it, and since when or how many. */
export function DeskRow({
  title,
  detail,
  aside,
  picked,
  onPick,
}: {
  title: string;
  detail: ReactNode;
  aside: ReactNode;
  picked: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      onClick={onPick}
      className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-white/5 aria-pressed:bg-white/10"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        <span className="block truncate text-xs text-fg-2">{detail}</span>
      </span>
      <span className="shrink-0 text-xs text-fg-3 tabular-nums">{aside}</span>
    </button>
  );
}
