import { useState } from 'react';
import type { Scenario } from '@dyingstar-admin/contracts/universesimulator';
import { Button } from '@/components/ui/button';
import { groundOf, useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import { wantedAt } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { timeline } from '~/lib/scenarios';
import { ConfirmButton } from './ConfirmButton';
import { VillagePicker } from './VillagePicker';

/** Asked at once, no more: each village has its own sun, and its own answer. */
const AT_ONCE = 4;
/** Villages one scenario is played in at a time. */
const MOST = 50;

interface PlayWidelyProps {
  scenario: Scenario;
  villages: readonly Mark[];
  eventful: Eventful;
  onClose: () => void;
}

/** Plays a scenario in several villages: at its own hour in each, and says where it was refused. */
export function PlayWidely({ scenario, villages, eventful, onClose }: PlayWidelyProps) {
  const { n } = useNebulaText();
  const { play } = useEventPlans();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [playing, setPlaying] = useState(false);
  const [outcome, setOutcome] = useState<{ done: number; refused: string[] } | null>(null);
  const start = async () => {
    setPlaying(true);
    const { kinds, events, now } = eventful;
    const left = villages.filter((v) => picked.has(v.id));
    const total = left.length;
    const refused: string[] = [];
    const next = async (): Promise<void> => {
      const mark = left.shift();
      if (!mark) return;
      const placed = timeline(scenario.steps, kinds, groundOf(eventful, mark), events);
      const wanted = placed.flatMap(({ kind, at }) =>
        kind && at !== null ? [wantedAt(kind, at, now)] : [],
      );
      const room = wanted.length === placed.length;
      await (
        room
          ? play.mutateAsync({ villageId: mark.id, name: scenario.name, events: wanted })
          : Promise.reject(new Error('no room'))
      ).catch(() => refused.push(mark.name ?? mark.id));
      return next();
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    setPlaying(false);
    setOutcome({ done: total - refused.length, refused });
  };
  if (outcome) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        <p role="status">{n('widely.done', { count: outcome.done })}</p>
        {outcome.refused.length > 0 && (
          <p className="text-amber-400">
            {n('widely.refused', { villages: outcome.refused.join(', ') })}
          </p>
        )}
        <Button size="sm" variant="outline" className="self-start" onClick={onClose}>
          {n('events.plan.close')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line-strong p-3">
      <VillagePicker
        villages={villages.map(({ id, name }) => ({ id, name: name ?? id }))}
        picked={picked}
        onChange={setPicked}
      />
      {picked.size > MOST && (
        <p className="text-xs text-destructive">{n('widely.tooMany', { count: MOST })}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {picked.size > 0 && picked.size <= MOST && (
          <ConfirmButton
            label={n('widely.go', { count: picked.size })}
            effect={n('widely.effect')}
            confirm={n('events.plan.confirm')}
            cancel={n('events.plan.back')}
            pending={playing}
            onConfirm={() => void start()}
          />
        )}
        <Button variant="ghost" size="sm" disabled={playing} onClick={onClose}>
          {n('events.plan.close')}
        </Button>
      </div>
    </div>
  );
}
