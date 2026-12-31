import { Controller, useFieldArray, type UseFormReturn, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { LawCatalogue } from '@dyingstar-admin/contracts/law';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { HolderField } from '@/components/organisms/HolderField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLawText } from '@/hooks/useLawText';
import { newExemption, type ExemptionRow, type FormError, type LawForm } from '@/lib/laws';

const TYPES = ['authorization', 'member', 'corporation', 'player', 'standing'] as const;

interface LawExemptionsFieldProps {
  form: UseFormReturn<LawForm>;
  catalogue: LawCatalogue;
}

/** Who the law spares: an authorization's holders, the power's members, someone, a good standing. */
export function LawExemptionsField({ form, catalogue }: LawExemptionsFieldProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'exemptions' });
  const rows = useWatch({ control: form.control, name: 'exemptions' });
  const errors = form.formState.errors.exemptions;
  const message = (i: number, field: 'code' | 'id' | 'min') => {
    const code = errors?.[i]?.[field]?.message as FormError | undefined;
    return code && t(`laws.form.errors.${code}`);
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">{t('laws.form.exemptions')}</legend>
      <p className="text-xs text-fg-3">{t('laws.form.exemptionsHint')}</p>
      {fields.map((row, i) => {
        const e: ExemptionRow = rows[i] ?? row;
        const id = `exemption-${i}`;
        return (
          <div
            key={row.id}
            role="group"
            aria-label={t('laws.form.exemption', { n: i + 1 })}
            className="flex flex-wrap items-start gap-3 rounded-lg border p-3"
          >
            <LabelledField id={`${id}-type`} label={t('laws.form.exemptionType')}>
              <Controller
                control={form.control}
                name={`exemptions.${i}.type`}
                render={({ field }) => (
                  <OptionSelect<ExemptionRow['type']>
                    size="default"
                    label={t('laws.form.exemptionType')}
                    value={field.value}
                    options={TYPES.map((v) => ({ value: v, label: t(`laws.exemptionTypes.${v}`) }))}
                    onChange={(type) => {
                      field.onChange(type);
                      // A player's id would not be a corporation's.
                      form.setValue(`exemptions.${i}.id`, '');
                    }}
                    className="w-56"
                  />
                )}
              />
            </LabelledField>
            {e.type === 'authorization' && (
              <LabelledField
                id={`${id}-code`}
                label={t('laws.authorizations.code')}
                hint={t('laws.authorizations.codeHint')}
                error={message(i, 'code')}
                className="min-w-48 flex-1"
              >
                <Input
                  id={`${id}-code`}
                  aria-invalid={!!errors?.[i]?.code}
                  aria-describedby={`${id}-code-message`}
                  {...form.register(`exemptions.${i}.code`)}
                />
              </LabelledField>
            )}
            {(e.type === 'player' || e.type === 'corporation') && (
              <LabelledField
                id={`${id}-id`}
                label={t(`laws.holder.${e.type}`)}
                error={message(i, 'id')}
                className="min-w-64 flex-1"
              >
                <Controller
                  control={form.control}
                  name={`exemptions.${i}.id`}
                  render={({ field }) => (
                    <HolderField
                      id={`${id}-id`}
                      type={e.type as 'player' | 'corporation'}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </LabelledField>
            )}
            {e.type === 'standing' && (
              <>
                <LabelledField id={`${id}-domain`} label={t('laws.form.domain')}>
                  <Controller
                    control={form.control}
                    name={`exemptions.${i}.domain`}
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
                <LabelledField
                  id={`${id}-min`}
                  label={t('laws.form.minStanding')}
                  error={message(i, 'min')}
                  className="w-36"
                >
                  <Input
                    id={`${id}-min`}
                    type="number"
                    aria-invalid={!!errors?.[i]?.min}
                    aria-describedby={`${id}-min-message`}
                    {...form.register(`exemptions.${i}.min`, { valueAsNumber: true })}
                  />
                </LabelledField>
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="ml-auto"
              aria-label={t('laws.form.removeExemption', { n: i + 1 })}
              onClick={() => remove(i)}
            >
              <Trash2Icon />
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        disabled={fields.length >= 20}
        onClick={() => append(newExemption())}
      >
        <PlusIcon />
        {t('laws.form.addExemption')}
      </Button>
    </fieldset>
  );
}
