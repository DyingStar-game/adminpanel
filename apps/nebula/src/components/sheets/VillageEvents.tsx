import { useCan } from '@/hooks/useCan';
import { useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import { ConfirmButton } from '../ConfirmButton';
import { EventRow } from '../EventRow';
import { PlanEvent } from './PlanEvent';
import { PlanRefusal } from './PlanRefusal';
import { PlayScenario } from './PlayScenario';

/** The next few, and those people planned: the others are in the panel of the events. */
const ROWS = 4;

/** What a village lives through, what comes to it, and what one has happen there. */
export function VillageEvents({ mark, eventful }: { mark: Mark; eventful: Eventful | null }) {
  const { n } = useNebulaText();
  const can = useCan();
  const { callOff, stop } = useEventPlans();
  if (!eventful) return null;
  const { events, now } = eventful;
  const plans = can('events.plan');
  const shown = events
    .filter((e) => e.villageId === mark.id)
    .filter((e, i) => i < ROWS || e.planned);
  const mine = shown.filter((e) => plans && e.planned && e.kind.plan?.allowed);
  const underWay = (e: (typeof shown)[number]) => e.from <= now;
  // Under way, only what the simulator can undo may be stopped.
  const stoppable = (e: (typeof shown)[number]) =>
    !!e.kind.plan?.stoppable && e.to !== null && e.to > now;
  // What may still be called off: alone, or with the scenario it is part of.
  const ahead = mine.filter((e) => !underWay(e) || stoppable(e));
  const runs = new Map(ahead.flatMap(({ run }) => (run ? [[run.id, run.name] as const] : [])));
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('events.title')}</h3>
      {shown.length === 0 && <p className="text-sm text-fg-2">{n('events.none')}</p>}
      <ul className="flex flex-col gap-1.5">
        {shown.map((event) => (
          <li key={event.id} className="flex flex-col items-start gap-1.5">
            <EventRow event={event} now={now} />
            {plans && event.planned && underWay(event) && !stoppable(event) && (
              <p className="text-xs text-fg-2">{n('events.plan.underWay')}</p>
            )}
            {ahead.includes(event) && !event.run && (
              <ConfirmButton
                label={n(underWay(event) ? 'events.plan.stop' : 'events.plan.callOff')}
                effect={n(underWay(event) ? 'events.plan.stopEffect' : 'events.plan.callOffEffect')}
                confirm={n(
                  underWay(event) ? 'events.plan.stopConfirm' : 'events.plan.callOffConfirm',
                )}
                cancel={n('events.plan.keep')}
                pending={callOff.isPending}
                onConfirm={() => callOff.mutate(event.planned ?? '')}
              />
            )}
          </li>
        ))}
      </ul>
      {[...runs].map(([id, name]) => (
        <ConfirmButton
          key={id}
          label={n('events.scenarios.stop', { name })}
          effect={n('events.scenarios.stopEffect')}
          confirm={n('events.scenarios.stopConfirm')}
          cancel={n('events.plan.keep')}
          pending={stop.isPending}
          onConfirm={() => stop.mutate(id)}
        />
      ))}
      <PlanRefusal error={callOff.error ?? stop.error} />
      {plans && (
        <>
          <PlanEvent key={`event-${mark.id}`} mark={mark} eventful={eventful} />
          <PlayScenario key={`scenario-${mark.id}`} mark={mark} eventful={eventful} />
        </>
      )}
    </section>
  );
}
