import { useState } from 'react';
import type { Scenario } from '@dyingstar-admin/contracts/universesimulator';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import type { Eventful } from '~/hooks/useEvents';
import { useScenarioBook, useScenarios } from '~/hooks/useScenarios';
import { useNebulaText } from '~/i18n';
import type { EventKind } from '~/lib/events';
import type { Mark } from '~/lib/marks';
import { mayPlay, plannable } from '~/lib/scenarios';
import { ConfirmButton } from './ConfirmButton';
import { EventSign } from './EventSign';
import { PlayWidely } from './PlayWidely';
import { ScenarioEditor } from './ScenarioEditor';

/** The scenarios the staff wrote; each is played from the sheet of a village. */
export function ScenarioBook({
  kinds,
  villages = [],
  eventful = null,
}: {
  kinds: readonly EventKind[];
  villages?: readonly Mark[];
  eventful?: Eventful | null;
}) {
  const { n } = useNebulaText();
  const can = useCan();
  const { data: scenarios, isError } = useScenarios();
  const { write, remove } = useScenarioBook();
  const [writing, setWriting] = useState<Scenario | 'new' | null>(null);
  const [widely, setWidely] = useState<string | null>(null);
  const mine = can('events.plan') ? plannable(kinds) : [];
  if (writing) {
    const scenario = writing === 'new' ? null : writing;
    return (
      <ScenarioEditor
        scenario={scenario}
        kinds={mine}
        pending={write.isPending}
        failed={write.isError}
        onSave={(body) =>
          write.mutate({ id: scenario?.id ?? null, ...body }, { onSuccess: () => setWriting(null) })
        }
        onClose={() => {
          write.reset();
          setWriting(null);
        }}
      />
    );
  }
  return (
    <>
      <p className="text-sm text-fg-2">
        {isError
          ? n('events.unavailable')
          : scenarios?.length === 0
            ? n('events.scenarios.none')
            : n('events.scenarios.hint')}
      </p>
      <ul className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        {scenarios?.map((scenario) => (
          <li key={scenario.id} className="flex flex-col gap-1.5">
            <span className="text-sm">{scenario.name}</span>
            <span className="flex flex-wrap gap-1">
              {scenario.steps.map(({ kind }, i) => (
                <EventSign key={i} family={kinds.find((k) => k.id === kind)?.family ?? 'other'} />
              ))}
            </span>
            {mine.length > 0 && mayPlay(scenario.steps, kinds) && (
              <span className="flex flex-wrap gap-2">
                {eventful && villages.length > 0 && (
                  <Button size="sm" onClick={() => setWidely(scenario.id)}>
                    {n('widely.open')}
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setWriting(scenario)}>
                  {n('events.scenarios.change')}
                </Button>
                <ConfirmButton
                  label={n('events.scenarios.remove')}
                  effect={n('events.scenarios.removeEffect')}
                  confirm={n('events.scenarios.removeConfirm')}
                  cancel={n('events.plan.keep')}
                  pending={remove.isPending}
                  onConfirm={() => remove.mutate(scenario.id)}
                />
              </span>
            )}
            {eventful && widely === scenario.id && (
              <PlayWidely
                scenario={scenario}
                villages={villages}
                eventful={eventful}
                onClose={() => setWidely(null)}
              />
            )}
          </li>
        ))}
      </ul>
      {remove.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('events.scenarios.failed')}
        </p>
      )}
      {mine.length > 0 && (
        <Button size="sm" className="self-start" onClick={() => setWriting('new')}>
          {n('events.scenarios.write')}
        </Button>
      )}
    </>
  );
}
