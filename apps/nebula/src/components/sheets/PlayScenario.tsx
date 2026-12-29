import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { groundOf, useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useScenarios } from '~/hooks/useScenarios';
import { useNebulaText } from '~/i18n';
import { wantedAt } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { mayPlay, timeline } from '~/lib/scenarios';
import { delayText, inLanguage, momentText } from '~/lib/words';
import { ConfirmButton } from '../ConfirmButton';
import { EventSign } from '../EventSign';
import { PlanRefusal } from './PlanRefusal';

/** Plays a scenario in a village: every step at its real moment, seen before the click that does it. */
export function PlayScenario({ mark, eventful }: { mark: Mark; eventful: Eventful }) {
  const { n, locale } = useNebulaText();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const { data: scenarios = [] } = useScenarios();
  const { play } = useEventPlans();
  const { kinds, now } = eventful;
  const mine = scenarios.filter((s) => mayPlay(s.steps, kinds));
  if (mine.length === 0) return null;
  if (!open) {
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        {n('events.scenarios.play')}
      </Button>
    );
  }

  const choose = (id: string | null) => {
    setChosen(id);
    play.reset();
  };
  const close = () => {
    setOpen(false);
    choose(null);
  };
  const scenario = mine.find((s) => s.id === chosen);
  const placed = scenario
    ? timeline(scenario.steps, kinds, groundOf(eventful, mark), eventful.events)
    : [];
  const events = placed.flatMap(({ kind, at }) =>
    kind && at !== null ? [wantedAt(kind, at, now)] : [],
  );
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line-strong p-3">
      <div role="group" aria-label={n('events.scenarios.title')} className="flex flex-wrap gap-1">
        {mine.map(({ id, name }) => (
          <Button
            key={id}
            size="sm"
            variant={id === chosen ? 'secondary' : 'ghost'}
            aria-pressed={id === chosen}
            onClick={() => choose(id)}
          >
            {name}
          </Button>
        ))}
      </div>
      {placed.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {placed.map(({ kind, id, at, late }, i) => (
            <li key={i} className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2.5 text-sm">
                <EventSign family={kind?.family ?? 'other'} />
                <span className="min-w-0 flex-1 truncate">
                  {kind ? inLanguage(kind.name, locale) : id}
                </span>
                {at === null ? (
                  <span className="shrink-0 text-xs text-destructive">
                    {n('events.scenarios.noRoom')}
                  </span>
                ) : (
                  <span
                    className="shrink-0 text-xs text-fg-3"
                    title={momentText(new Date(at * 1000).toISOString(), locale)}
                  >
                    {delayText(n, at - now, locale)}
                  </span>
                )}
              </div>
              {late && <p className="text-xs text-amber-400">{n('events.scenarios.late')}</p>}
              {/* Once for each kind. */}
              {kind?.plan && placed.findIndex((step) => step.id === id) === i && (
                <p className="text-xs text-fg-3">{inLanguage(kind.plan.effect, locale)}</p>
              )}
            </li>
          ))}
        </ol>
      )}
      <PlanRefusal error={play.error} />
      <div className="flex flex-wrap gap-2">
        {scenario && events.length === placed.length && (
          <ConfirmButton
            key={scenario.id}
            label={n('events.scenarios.go')}
            effect={n('events.scenarios.goEffect', { place: mark.name ?? '' })}
            confirm={n('events.plan.confirm')}
            cancel={n('events.plan.back')}
            pending={play.isPending}
            onConfirm={() =>
              play.mutate({ villageId: mark.id, name: scenario.name, events }, { onSuccess: close })
            }
          />
        )}
        <Button variant="ghost" size="sm" onClick={close}>
          {n('events.plan.close')}
        </Button>
      </div>
    </div>
  );
}
