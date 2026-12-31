import type { PointerEvent } from 'react';
import { lineChartGeometry } from '@/lib/simulation';

const BOX = { width: 252, height: 48, padding: { left: 2, right: 6, top: 6, bottom: 4 } };

/** Hours from now: past ones are negative. */
interface Timed {
  hour: number;
}

interface TimeChartProps<P extends Timed> {
  title: string;
  current: P[];
  /** A second line, set against the first. */
  tried?: P[] | null;
  value: (point: P) => number;
  format: (value: number) => string;
  /** Values the scale always holds, such as 0 and 1 for a share. */
  bounds?: number[];
  /** The hour under the pointer, the same on every curve; none: the end is read. */
  hour: number | null;
  onHour: (hour: number | null) => void;
  /** The point read, on each line. */
  read: { current: P; tried?: P | null };
}

/** One figure over time; with a second line, the first goes grey. */
export function TimeChart<P extends Timed>({
  title,
  current,
  tried = null,
  value,
  format,
  bounds = [],
  hour,
  onHour,
  read,
}: TimeChartProps<P>) {
  const series = (points: P[]) => points.map((p) => ({ t: p.hour, v: value(p) }));
  // Both lines on one scale: the other line's values are its references.
  const scale = (points: P[], other: P[]) =>
    lineChartGeometry(series(points), [...bounds, ...other.map(value)], BOX);
  const now = scale(current, tried ?? []);
  const then = tried && scale(tried, current);
  const follow = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const x = ((event.clientX - box.left) / box.width) * BOX.width;
    const share = (x - now.inner.left) / (now.inner.right - now.inner.left);
    onHour(now.tMin + Math.min(1, Math.max(0, share)) * (now.tMax - now.tMin));
  };
  const before = format(value(read.current));
  const after = read.tried ? format(value(read.tried)) : null;
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate text-fg-2">{title}</span>
        <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
          {after !== null && after !== before && (
            <s className="text-xs text-fg-3 no-underline">{before} →</s>
          )}
          <span className="font-medium">{after ?? before}</span>
        </span>
      </figcaption>
      <svg
        role="img"
        aria-label={`${title}: ${after !== null && after !== before ? `${before} → ` : ''}${after ?? before}`}
        viewBox={`0 0 ${BOX.width} ${BOX.height}`}
        className="h-auto w-full touch-none"
        onPointerMove={follow}
        onPointerLeave={() => onHour(null)}
      >
        <line
          x1={now.inner.left}
          x2={now.inner.right}
          y1={now.inner.bottom}
          y2={now.inner.bottom}
          className="stroke-border"
        />
        {hour !== null && (
          <line
            x1={now.x(read.current.hour)}
            x2={now.x(read.current.hour)}
            y1={now.inner.top}
            y2={now.inner.bottom}
            className="stroke-line-strong"
          />
        )}
        <path
          d={now.path}
          fill="none"
          className={then ? 'stroke-fg-3' : 'stroke-link'}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {then && (
          <path
            d={then.path}
            fill="none"
            className="stroke-link"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        )}
        <circle
          cx={now.x((read.tried ?? read.current).hour)}
          cy={(then ?? now).y(value(read.tried ?? read.current))}
          r={4}
          className="fill-link stroke-surface-2"
          strokeWidth={2}
        />
      </svg>
    </figure>
  );
}
