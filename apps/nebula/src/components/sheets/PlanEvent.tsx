import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { groundOf, useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import { openings, wantedAt, type EventKind } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { plannable } from '~/lib/scenarios';
import { delayText, inLanguage, momentText } from '~/lib/words';
import { ConfirmButton } from '../ConfirmButton';
import { EventSign } from '../EventSign';
import { PlanRefusal } from './PlanRefusal';

/**
 * Has something happen in a village: what, when, then its effect before the click that does it. The
 * kinds, who may, their moments and their effects come from the simulator.
 */
export function PlanEvent({ mark, eventful }: { mark: Mark; eventful: Eventful }) {
  const { n, locale } = useNebulaText();
  const [open, setOpen] = useState(false);
  const [kindId, setKindId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const { plan } = useEventPlans();
  const { now } = eventful;
  const kinds = plannable(eventful.kinds);
  if (kinds.length === 0) return null;
  if (!open) {
    return (
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        {n('events.plan.open')}
      </Button>
    );
  }

  const choose = (id: string | null) => {
    setKindId(id);
    setChosen(null);
    plan.reset();
  };
  const close = () => {
    setOpen(false);
    choose(null);
  };
  const kind = kinds.find((k) => k.id === kindId);
  const moments = kind ? openings(kind, groundOf(eventful, mark)) : [];
  const at = moments.find((m) => m === chosen) ?? moments[0];
  const send = (of: EventKind, moment: number) =>
    plan.mutate({ villageId: mark.id, ...wantedAt(of, moment, now) }, { onSuccess: close });
  const inTime = (moment: number) => delayText(n, moment - now, locale);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line-strong p-3">
      <div role="group" aria-label={n('events.plan.what')} className="flex flex-wrap gap-1">
        {kinds.map((k) => (
          <Button
            key={k.id}
            size="sm"
            variant={k.id === kindId ? 'secondary' : 'ghost'}
            aria-pressed={k.id === kindId}
            onClick={() => choose(k.id)}
          >
            <EventSign family={k.family} />
            {inLanguage(k.name, locale)}
          </Button>
        ))}
      </div>
      {moments.length > 0 && (
        <div role="group" aria-label={n('events.plan.when')} className="flex flex-wrap gap-1">
          {moments.map((moment) => (
            <Button
              key={moment}
              size="sm"
              variant={moment === at ? 'secondary' : 'ghost'}
              aria-pressed={moment === at}
              title={momentText(new Date(moment * 1000).toISOString(), locale)}
              onClick={() => setChosen(moment)}
            >
              {inTime(moment)}
            </Button>
          ))}
        </div>
      )}
      {kind && at === undefined && <p className="text-sm text-fg-2">{n('events.plan.noRoom')}</p>}
      <PlanRefusal error={plan.error} />
      <div className="flex flex-wrap gap-2">
        {kind?.plan && at !== undefined && (
          <ConfirmButton
            key={kind.id}
            label={n('events.plan.go')}
            effect={`${inLanguage(kind.plan.effect, locale)} (${inTime(at)})`}
            confirm={n('events.plan.confirm')}
            cancel={n('events.plan.back')}
            pending={plan.isPending}
            onConfirm={() => send(kind, at)}
          />
        )}
        <Button variant="ghost" size="sm" onClick={close}>
          {n('events.plan.close')}
        </Button>
      </div>
    </div>
  );
}
