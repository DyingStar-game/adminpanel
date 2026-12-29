import type { Eventful } from '~/hooks/useEvents';
import { useNebulaText } from '~/i18n';
import { EventRow } from '../EventRow';

/** The next few: the others are in the panel of the events. */
const ROWS = 4;

/** What a village lives through, and what comes to it. */
export function VillageEvents({
  villageId,
  eventful,
}: {
  villageId: string;
  eventful: Eventful | null;
}) {
  const { n } = useNebulaText();
  const events = eventful?.events.filter((e) => e.villageId === villageId) ?? [];
  if (!eventful || events.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{n('events.title')}</h3>
      <ul className="flex flex-col gap-1.5">
        {events.slice(0, ROWS).map((event) => (
          <li key={event.id}>
            <EventRow event={event} now={eventful.now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
