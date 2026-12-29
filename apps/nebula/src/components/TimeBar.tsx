import { useEffect, useMemo, useState } from 'react';
import { PauseIcon, PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePast } from '~/hooks/usePast';
import { useNebulaText } from '~/i18n';
import type { Network } from '~/lib/marks';
import { frameOf, PAST_PERIODS, shortages, type Moment } from '~/lib/past';
import { momentText } from '~/lib/words';
import { useView } from '~/stores/view';
import { Panel } from './Panel';
import { PeriodPicker } from './PeriodPicker';

/** Milliseconds each instant stays when time is played. */
const PLAY_MS = 180;
const STRIP = { height: 24, gap: 0.25 };

/** Time under one's finger: how many villages lacked something, instant after instant. */
export function TimeBar({ moment, network }: { moment: Moment; network: Network | undefined }) {
  const { n, locale } = useNebulaText();
  const { goBack, resource } = useView();
  const { data: past, isError } = usePast(moment.days);
  const [playing, setPlaying] = useState(false);
  const short = useMemo(
    () => (past && network ? shortages(network, past, resource) : []),
    [past, network, resource],
  );
  const last = (past?.times.length ?? 0) - 1;
  const frame = past ? frameOf(past, moment) : -1;
  const time = past?.times[frame];
  const show = (to: number) => goBack({ ...moment, frame: to });
  const going = playing && frame < last;

  useEffect(() => {
    if (!going) return;
    const timer = setTimeout(() => goBack({ ...moment, frame: frame + 1 }), PLAY_MS);
    return () => clearTimeout(timer);
  }, [going, frame, moment, goBack]);

  const play = () => {
    // At the end, it starts over.
    if (!going && frame >= last) show(0);
    setPlaying(!going);
  };
  const most = Math.max(1, ...short.map((count) => count ?? 0));
  const count = short[frame];
  const then = count == null ? n('past.nothing') : n('past.short', { count });
  const said = isError
    ? n('past.unavailable')
    : !past
      ? n('past.reading')
      : !time
        ? n('past.nothing')
        : `${momentText(time, locale)} · ${then}`;
  return (
    <Panel aria-label={n('past.title')} className="relative flex w-[34rem] flex-col gap-2 p-3">
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="text-sm font-medium tabular-nums">
          {said}
        </p>
        <Button size="sm" onClick={() => goBack(null)}>
          {n('past.now')}
        </Button>
      </div>
      {past && time && (
        <div className="flex items-end gap-3">
          <Button
            size="icon"
            variant="outline"
            aria-label={n(going ? 'past.pause' : 'past.play')}
            title={n(going ? 'past.pause' : 'past.play')}
            onClick={play}
          >
            {going ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
          </Button>
          <div className="min-w-0 flex-1">
            <svg
              aria-hidden
              viewBox={`0 0 ${short.length} ${STRIP.height}`}
              preserveAspectRatio="none"
              className="h-6 w-full px-2"
            >
              {short.map((villages, i) => (
                <rect
                  key={past.times[i]}
                  x={i}
                  width={1 - STRIP.gap}
                  y={STRIP.height * (1 - (villages ?? 0) / most)}
                  height={(STRIP.height * (villages ?? 0)) / most}
                  className={i === frame ? 'fill-link' : 'fill-fg-3'}
                />
              ))}
            </svg>
            <input
              type="range"
              aria-label={n('past.instant')}
              aria-valuetext={said}
              min={0}
              max={last}
              value={frame}
              className="block h-4 w-full cursor-pointer accent-link"
              onChange={(event) => {
                setPlaying(false);
                show(Number(event.target.value));
              }}
            />
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-fg-3">{n('past.known')}</p>
        <PeriodPicker
          label={n('past.period')}
          periods={PAST_PERIODS}
          value={moment.days}
          onChange={(days) => goBack({ days, frame: null })}
        />
      </div>
    </Panel>
  );
}
