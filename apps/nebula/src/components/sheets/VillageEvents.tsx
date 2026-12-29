import { useCan } from '@/hooks/useCan';
import { useEventPlans, type Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import type { Mark } from '~/lib/marks';
import { ConfirmButton } from '../ConfirmButton';
import { EventRow } from '../EventRow';
import { PlanEvent } from './PlanEvent';

/** The next few, and those people planned: the others are in the panel of the events. */
const ROWS = 4;

/** What a village lives through, what comes to it, and what one has happen there. */
export function VillageEvents({
  mark,
  body,
  eventful,
}: {
  mark: Mark;
  body: Body;
  eventful: Eventful | null;
}) {
  const { n } = useNebulaText();
  const can = useCan();
  const { callOff } = useEventPlans();
  if (!eventful) return null;
  const { events, now } = eventful;
  const shown = events
    .filter((e) => e.villageId === mark.id)
    .filter((e, i) => i < ROWS || e.planned);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('events.title')}</h3>
      {shown.length === 0 && <p className="text-sm text-fg-2">{n('events.none')}</p>}
      <ul className="flex flex-col gap-1.5">
        {shown.map((event) => (
          <li key={event.id} className="flex flex-col items-start gap-1.5">
            <EventRow event={event} now={now} />
            {event.planned &&
              event.from > now &&
              event.kind.plan?.allowed &&
              can('events.plan') && (
                <ConfirmButton
                  label={n('events.plan.callOff')}
                  effect={n('events.plan.callOffEffect')}
                  confirm={n('events.plan.callOffConfirm')}
                  cancel={n('events.plan.keep')}
                  pending={callOff.isPending}
                  onConfirm={() => callOff.mutate(event.planned ?? '')}
                />
              )}
          </li>
        ))}
      </ul>
      {callOff.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('events.plan.failed')}
        </p>
      )}
      <PlanEvent key={mark.id} mark={mark} body={body} eventful={eventful} />
    </section>
  );
}
