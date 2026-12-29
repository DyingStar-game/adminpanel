import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { ApiError } from '@/lib/api';
import { FORESEEN_DAYS, useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useDustWalls, useWeather } from '~/hooks/useWeather';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { openings, WALL, type EventKind } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { hoursText, inLanguage, momentText } from '~/lib/words';
import { ConfirmButton } from '../ConfirmButton';
import { EventSign } from '../EventSign';

/**
 * Has something happen in a village: what, when, then its effect before the click that does it. The
 * kinds, who may, their moments and their effects come from the simulator; walls of dust, from the
 * weather.
 */
export function PlanEvent({
  mark,
  body,
  eventful,
}: {
  mark: Mark;
  body: Body;
  eventful: Eventful;
}) {
  const { n, locale } = useNebulaText();
  const can = useCan();
  const [open, setOpen] = useState(false);
  const [kindId, setKindId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const { plan } = useEventPlans();
  const { call } = useDustWalls(body.id);
  const { data: weather } = useWeather(body.id);
  const { now, clock } = eventful;
  const here = eventful.events.filter((e) => e.villageId === mark.id);
  const blows = !!weather?.grid && can('weather.dustWall');
  const kinds = [
    ...(can('events.plan') ? eventful.kinds.filter((k) => k.plan?.allowed) : []),
    ...(blows ? [WALL] : []),
  ];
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
    call.reset();
  };
  const close = () => {
    setOpen(false);
    choose(null);
  };
  const kind = kinds.find((k) => k.id === kindId);
  const wall = kind?.id === WALL.id;
  const moments = kind
    ? openings(kind, here, mark.at, clock, now, now + FORESEEN_DAYS * 86_400)
    : [];
  const at = moments.find((m) => m === chosen) ?? moments[0];
  const ready = wall ? !here.some((e) => e.kind.id === WALL.id) : at !== undefined;
  const send = (of: EventKind) =>
    wall
      ? call.mutate(mark.id, { onSuccess: close })
      : plan.mutate(
          // The soonest is the simulator's to work out: the time has passed since it was read.
          {
            villageId: mark.id,
            kind: of.id,
            ...(at === undefined || at <= now + (of.plan?.ahead ?? 0) ? {} : { from: at }),
          },
          { onSuccess: close },
        );
  const error = plan.error ?? call.error;
  const effect = (of: EventKind) =>
    of.plan
      ? inLanguage(of.plan.effect, locale)
      : n('weather.callEffect', { place: mark.name ?? '' });
  const inTime = (moment: number) =>
    moment <= now
      ? n('events.plan.atOnce')
      : n('events.in', { time: hoursText(n, (moment - now) / 3600, locale) });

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
      {kind && !wall && moments.length > 0 && (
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
      {kind && !ready && <p className="text-sm text-fg-2">{n('events.plan.noRoom')}</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error instanceof ApiError && error.status === 409
            ? n('events.plan.refused')
            : n('events.plan.failed')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {kind && ready && (
          <ConfirmButton
            key={kind.id}
            label={n('events.plan.go')}
            effect={wall || at === undefined ? effect(kind) : `${effect(kind)} (${inTime(at)})`}
            confirm={n('events.plan.confirm')}
            cancel={n('events.plan.back')}
            pending={plan.isPending || call.isPending}
            onConfirm={() => send(kind)}
          />
        )}
        <Button variant="ghost" size="sm" onClick={close}>
          {n('events.plan.close')}
        </Button>
      </div>
    </div>
  );
}
