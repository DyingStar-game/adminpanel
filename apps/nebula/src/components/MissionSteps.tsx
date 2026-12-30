import { XIcon } from 'lucide-react';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCan } from '@/hooks/useCan';
import { useSimulationNetwork } from '@/hooks/useSimulation';
import { formatQuantity } from '@/lib/simulation';
import { useResources } from '~/hooks/useResources';
import { useNebulaText } from '~/i18n';
import type { Mark } from '~/lib/marks';
import {
  MOST_STEPS,
  newStep,
  onShelves,
  STEP_KINDS,
  villageNamed,
  type StepDraft,
} from '~/lib/missionSteps';

const VILLAGES = 'written-villages';

interface MissionStepsProps {
  steps: readonly StepDraft[];
  villages: readonly Mark[];
  onChange: (steps: StepDraft[]) => void;
}

/** What a mission asks for, one step after the other, each of a style the game knows how to play. */
export function MissionSteps({ steps, villages, onChange }: MissionStepsProps) {
  const { n, locale } = useNebulaText();
  const reads = useCan()('simulation.view');
  const resources = useResources(reads);
  const { data: network } = useSimulationNetwork(undefined, reads);
  // Without the goods, a mission can only send people somewhere.
  const kinds = reads ? STEP_KINDS : STEP_KINDS.slice(0, 1);
  const change = (id: number, over: Partial<StepDraft>) =>
    onChange(steps.map((s) => (s.id === id ? { ...s, ...over } : s)));
  const place = (step: StepDraft, end: 'from' | 'to') => (
    <label className="flex flex-col gap-1 text-sm">
      {n(end === 'from' ? 'written.from' : step.kind === 'visit' ? 'written.where' : 'written.to')}
      <Input
        list={VILLAGES}
        value={step[end]}
        aria-invalid={!!step[end] && !villageNamed(villages, step[end])}
        onChange={(event) => change(step.id, { [end]: event.target.value })}
      />
    </label>
  );
  return (
    <>
      <datalist id={VILLAGES}>
        {villages.map((v) => (
          <option key={v.id} value={v.name ?? ''} />
        ))}
      </datalist>
      {steps.map((step, i) => {
        const unit = resources.find((r) => r.id === step.good)?.unit ?? '';
        const has = onShelves(step, villages, network);
        return (
          <fieldset
            key={step.id}
            className="flex min-w-0 flex-col gap-2 rounded-lg border border-line-strong p-3"
          >
            <legend className="px-1 text-xs text-fg-2">
              {n('written.step', { number: i + 1 })}
            </legend>
            <div className="flex items-center gap-2">
              <OptionSelect
                className="min-w-0 flex-1"
                label={n('written.style')}
                value={step.kind}
                options={kinds.map((kind) => ({ value: kind, label: n(`written.styles.${kind}`) }))}
                onChange={(kind) => change(step.id, { kind })}
              />
              {steps.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={n('written.removeStep', { number: i + 1 })}
                  title={n('written.removeStep', { number: i + 1 })}
                  onClick={() => onChange(steps.filter((s) => s.id !== step.id))}
                >
                  <XIcon />
                </Button>
              )}
            </div>
            {step.kind !== 'visit' && (
              <>
                <OptionSelect<string>
                  label={n('delivery.what')}
                  placeholder={n('delivery.what')}
                  value={step.good}
                  options={resources.map((r) => ({ value: r.id, label: r.label }))}
                  onChange={(good) => change(step.id, { good })}
                />
                <Input
                  inputMode="numeric"
                  value={step.quantity}
                  aria-label={n('delivery.quantity')}
                  placeholder={`${n('delivery.quantity')}${unit ? ` (${unit})` : ''}`}
                  onChange={(event) => change(step.id, { quantity: event.target.value })}
                />
              </>
            )}
            {step.kind === 'transport' && place(step, 'from')}
            {has !== undefined && (
              <p
                className={
                  Number(step.quantity) > has ? 'text-xs text-amber-400' : 'text-xs text-fg-3'
                }
              >
                {n('written.onShelves', {
                  place: step.from.trim(),
                  quantity: `${formatQuantity(has, locale)} ${unit}`.trim(),
                })}
              </p>
            )}
            {place(step, 'to')}
          </fieldset>
        );
      })}
      {steps.length < MOST_STEPS && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onChange([...steps, newStep(Math.max(...steps.map((s) => s.id)) + 1)])}
        >
          {n('written.addStep')}
        </Button>
      )}
    </>
  );
}
