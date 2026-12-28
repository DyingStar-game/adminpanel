import { Controller, useFieldArray, type UseFormReturn, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { LawCatalogue } from '@dyingstar-admin/contracts/law';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLawText } from '@/hooks/useLawText';
import {
  isCredits,
  newSanction,
  sanctionTypesOf,
  type FormError,
  type LawForm,
  type SanctionRow,
} from '@/lib/laws';

/** An amount that grows with nothing: a select cannot hold an empty value. */
const FIXED = '-';

interface LawStepFieldProps {
  form: UseFormReturn<LawForm>;
  catalogue: LawCatalogue;
  /** Which step: 0 is what the first offence costs. */
  step: number;
  /** The last step stands for every offence after it. */
  last: boolean;
  /** Removes the step; unset, it is the only one. */
  onRemove?: (() => void) | undefined;
}

/**
 * What one offence costs: a warning, a fine (fixed, or growing with a measure), standing. For an act
 * that does good, what it earns: a reward, standing.
 */
export function LawStepField({ form, catalogue, step, last, onRemove }: LawStepFieldProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const path = `steps.${step}.sanctions` as const;
  const { fields, append, remove } = useFieldArray({ control: form.control, name: path });
  const act = useWatch({ control: form.control, name: 'act' });
  const rows = useWatch({ control: form.control, name: path });
  const good = catalogue.acts[act]?.good;
  const types = sanctionTypesOf(good);
  const measured = Object.entries(catalogue.acts[act]?.attributes ?? {})
    .filter(([, a]) => a.type === 'number')
    .map(([name]) => ({ value: name, label: text.attribute(act, name) }));
  const stepKey =
    last && step > 0
      ? good
        ? 'laws.form.goodStepOn'
        : 'laws.form.stepOn'
      : good
        ? 'laws.form.goodStep'
        : 'laws.form.step';
  const errors = form.formState.errors.steps?.[step]?.sanctions;

  const numberInput = (i: number, field: 'amount' | 'rate' | 'above' | 'points', label: string) => {
    const id = `step-${step}-${i}-${field}`;
    const error = errors?.[i]?.[field]?.message as FormError | undefined;
    return (
      <LabelledField
        id={id}
        label={label}
        error={error && t(`laws.form.errors.${error}`, { max: text.number(catalogue.maxFine) })}
        className="w-36"
      >
        <Input
          id={id}
          type="number"
          step="any"
          aria-invalid={!!error}
          aria-describedby={`${id}-message`}
          {...form.register(`${path}.${i}.${field}`, { valueAsNumber: true })}
        />
      </LabelledField>
    );
  };

  return (
    <div
      role="group"
      aria-label={t(good ? 'laws.form.goodStep' : 'laws.form.step', { n: step + 1 })}
      className="flex flex-col gap-3 rounded-lg border p-3"
    >
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm font-semibold">{t(stepKey, { n: step + 1 })}</span>
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('laws.form.removeStep', { n: step + 1 })}
            onClick={onRemove}
          >
            <Trash2Icon />
          </Button>
        )}
      </div>
      {fields.map((row, i) => {
        const s: SanctionRow = rows[i] ?? row;
        return (
          <div key={row.id} className="flex flex-wrap items-start gap-3">
            <LabelledField
              id={`step-${step}-${i}-type`}
              label={t(good ? 'laws.form.benefit' : 'laws.form.sanction')}
            >
              <Controller
                control={form.control}
                name={`${path}.${i}.type`}
                render={({ field }) => (
                  <OptionSelect<SanctionRow['type']>
                    size="default"
                    label={t(good ? 'laws.form.benefit' : 'laws.form.sanction')}
                    value={field.value}
                    options={types.map((v) => ({ value: v, label: t(`laws.sanctionTypes.${v}`) }))}
                    onChange={field.onChange}
                    className="w-44"
                  />
                )}
              />
            </LabelledField>
            {isCredits(s) && (
              <>
                {numberInput(i, 'amount', t('laws.form.amount'))}
                {measured.length > 0 && (
                  <LabelledField id={`step-${step}-${i}-per`} label={t('laws.form.per')}>
                    <Controller
                      control={form.control}
                      name={`${path}.${i}.per`}
                      render={({ field }) => (
                        <OptionSelect<string>
                          size="default"
                          label={t('laws.form.per')}
                          value={field.value || FIXED}
                          options={[
                            { value: FIXED, label: t('laws.form.perNothing') },
                            ...measured,
                          ]}
                          onChange={(v) => field.onChange(v === FIXED ? '' : v)}
                          className="w-52"
                        />
                      )}
                    />
                  </LabelledField>
                )}
                {s.per && (
                  <>
                    {numberInput(
                      i,
                      'rate',
                      t('laws.form.rate', { unit: text.unit(act, s.per) || '1' }),
                    )}
                    {numberInput(i, 'above', t('laws.form.above'))}
                  </>
                )}
              </>
            )}
            {(s.type === 'standing' || s.type === 'praise') && (
              <>
                <LabelledField id={`step-${step}-${i}-domain`} label={t('laws.form.domain')}>
                  <Controller
                    control={form.control}
                    name={`${path}.${i}.domain`}
                    render={({ field }) => (
                      <OptionSelect<string>
                        size="default"
                        label={t('laws.form.domain')}
                        value={field.value}
                        options={catalogue.standingDomains.map((d) => ({
                          value: d,
                          label: text.domain(d),
                        }))}
                        onChange={field.onChange}
                        className="w-40"
                      />
                    )}
                  />
                </LabelledField>
                {numberInput(i, 'points', t(good ? 'laws.form.goodPoints' : 'laws.form.points'))}
              </>
            )}
            {fields.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="ml-auto"
                aria-label={t('laws.form.removeSanction', { n: i + 1 })}
                onClick={() => remove(i)}
              >
                <Trash2Icon />
              </Button>
            )}
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="xs"
        className="self-start"
        disabled={fields.length >= 5}
        onClick={() => append(newSanction({ type: good ? 'reward' : 'fine' }))}
      >
        <PlusIcon />
        {t(good ? 'laws.form.addBenefit' : 'laws.form.addSanction')}
      </Button>
    </div>
  );
}
