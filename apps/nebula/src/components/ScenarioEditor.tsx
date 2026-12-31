import { useState } from 'react';
import { ArrowUpIcon, XIcon } from 'lucide-react';
import type {
  NewScenario,
  Scenario,
  ScenarioStep,
} from '@dyingstar-admin/contracts/universesimulator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNebulaText } from '~/i18n';
import type { EventKind } from '~/lib/events';
import { inUnit, LONGEST_NAME, MOST_STEPS, UNITS, type Unit } from '~/lib/scenarios';
import { inLanguage } from '~/lib/words';
import { EventSign } from './EventSign';

/** A step as it is being written: its unit stays the one chosen. */
interface Draft {
  key: number;
  kind: string;
  value: number;
  unit: Unit;
}
const drafted = (steps: readonly ScenarioStep[]): Draft[] =>
  steps.map(({ kind, after }, key) => ({ key, kind, ...inUnit(after) }));
/** The longest the simulator plans ahead. */
const LONGEST_S = 30 * UNITS.days;

/** Writes a scenario: a name, then what happens, each some time after the one before. */
export function ScenarioEditor({
  scenario,
  kinds,
  pending,
  failed,
  onSave,
  onClose,
}: {
  /** The one that is changed; null for a new one. */
  scenario: Scenario | null;
  kinds: readonly EventKind[];
  pending: boolean;
  failed: boolean;
  onSave: (scenario: NewScenario) => void;
  onClose: () => void;
}) {
  const { n, locale } = useNebulaText();
  const [name, setName] = useState(scenario?.name ?? '');
  const [steps, setSteps] = useState(() => drafted(scenario?.steps ?? []));
  const change = (key: number, over: Partial<Draft>) =>
    setSteps(steps.map((s) => (s.key === key ? { ...s, ...over } : s)));
  const add = (kind: string) =>
    setSteps([
      ...steps,
      {
        key: Math.max(-1, ...steps.map((s) => s.key)) + 1,
        kind,
        value: steps.length ? 1 : 0,
        unit: 'hours',
      },
    ]);
  const raise = (i: number) => {
    const [before, step] = [steps[i - 1], steps[i]];
    if (before && step) setSteps(steps.toSpliced(i - 1, 2, step, before));
  };
  const written = steps.map(({ kind, value, unit }) => ({
    kind,
    after: Math.round(value * UNITS[unit]),
  }));
  const tooLong = written.reduce((sum, s) => sum + s.after, 0) > LONGEST_S;
  return (
    <form
      className="flex min-h-0 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ name: name.trim(), steps: written });
      }}
    >
      <Input
        value={name}
        maxLength={LONGEST_NAME}
        placeholder={n('events.scenarios.name')}
        aria-label={n('events.scenarios.name')}
        onChange={(event) => setName(event.target.value)}
      />
      <ol className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        {steps.map(({ key, kind: id, value, unit }, i) => {
          const kind = kinds.find((k) => k.id === id);
          const title = kind ? inLanguage(kind.name, locale) : id;
          return (
            <li key={key} aria-label={title} className="flex flex-col gap-1.5">
              <span className="flex items-center gap-2 text-sm">
                <EventSign family={kind?.family ?? 'other'} />
                <span className="min-w-0 flex-1 truncate">{title}</span>
                {i > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={n('events.scenarios.raise')}
                    onClick={() => raise(i)}
                  >
                    <ArrowUpIcon />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={n('events.scenarios.drop')}
                  onClick={() => setSteps(steps.filter((s) => s.key !== key))}
                >
                  <XIcon />
                </Button>
              </span>
              <span className="flex items-center gap-2 text-xs text-fg-2">
                <Input
                  type="number"
                  min={0}
                  value={value}
                  aria-label={n('events.scenarios.delay')}
                  className="h-8 w-18"
                  onChange={(event) =>
                    change(key, { value: Math.max(0, Number(event.target.value)) })
                  }
                />
                <select
                  value={unit}
                  aria-label={n('events.scenarios.unit')}
                  className="h-8 rounded-md border border-line-strong bg-transparent px-2 text-fg-1"
                  onChange={(event) => change(key, { unit: event.target.value as Unit })}
                >
                  {(Object.keys(UNITS) as Unit[]).map((u) => (
                    <option key={u} value={u} className="bg-black">
                      {n(`events.scenarios.units.${u}`)}
                    </option>
                  ))}
                </select>
                {n(i ? 'events.scenarios.afterBefore' : 'events.scenarios.afterStart')}
              </span>
            </li>
          );
        })}
      </ol>
      {steps.length < MOST_STEPS && (
        <div role="group" aria-label={n('events.scenarios.add')} className="flex flex-col gap-1">
          <span className="text-xs text-fg-3">{n('events.scenarios.add')}</span>
          <span className="flex flex-wrap gap-1">
            {kinds.map((k) => (
              <Button key={k.id} type="button" variant="ghost" size="sm" onClick={() => add(k.id)}>
                <EventSign family={k.family} />
                {inLanguage(k.name, locale)}
              </Button>
            ))}
          </span>
        </div>
      )}
      {(tooLong || failed) && (
        <p role="alert" className="text-sm text-destructive">
          {tooLong ? n('events.scenarios.tooLong') : n('events.scenarios.failed')}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={pending || tooLong || !name.trim() || steps.length === 0}
        >
          {n('events.scenarios.save')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {n('events.plan.back')}
        </Button>
      </div>
    </form>
  );
}
