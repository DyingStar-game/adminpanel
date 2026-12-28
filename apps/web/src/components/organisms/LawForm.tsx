import { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { Law, LawCatalogue } from '@dyingstar-admin/contracts/law';
import { ChoiceField } from '@/components/molecules/ChoiceField';
import { LabelledField } from '@/components/molecules/LabelledField';
import { LawWordsField } from '@/components/molecules/LawWordsField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { LawConditionsField } from '@/components/organisms/LawConditionsField';
import { LawExemptionsField } from '@/components/organisms/LawExemptionsField';
import { LawFindings } from '@/components/organisms/LawFindings';
import { LawPreview } from '@/components/organisms/LawPreview';
import { LawRules } from '@/components/organisms/LawRules';
import { LawStepField } from '@/components/organisms/LawStepField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useCan } from '@/hooks/useCan';
import { useAmendLaw, useCreateLaw, useLawReview } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import {
  lawChange,
  keepKnown,
  LAW_SUBJECTS,
  lawFormSchema,
  lawToCreate,
  lawToReview,
  newSanction,
  rulesToTry,
  type FormError,
  type LawForm as LawFormValues,
} from '@/lib/laws';

interface LawFormProps {
  catalogue: LawCatalogue;
  initial: LawFormValues;
  /** The law amended; null to write a new one. */
  law: Law | null;
  /** The law written, or its new version. */
  onSaved: (id: string) => void;
  onCancel: () => void;
}

/**
 * Writes a law or amends one (ADR 0034). What can be chosen comes from `law`'s catalogue, so a new
 * act or measure of the game shows here without a change. A narrator writes laws on trial; putting
 * one in force is a lead's, after confirmation.
 */
export function LawForm({ catalogue, initial, law, onSaved, onCancel }: LawFormProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const lead = useCan()('law.enforce');
  const create = useCreateLaw();
  const amend = useAmendLaw();
  const schema = useMemo(() => lawFormSchema(catalogue), [catalogue]);
  const form = useForm<LawFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  });
  const steps = useFieldArray({ control: form.control, name: 'steps' });
  const values = useWatch({ control: form.control }) as LawFormValues;
  /** The values checked, waiting for the confirmation of a law in force. */
  const [toConfirm, setToConfirm] = useState<LawFormValues | null>(null);
  const errors = form.formState.errors;
  const review = useLawReview(lawToReview(values, law?.lineId));
  const message = (field: keyof LawFormValues) => {
    const code = errors[field]?.message as FormError | undefined;
    return code && t(`laws.form.errors.${code}`);
  };
  const act = catalogue.acts[values.act];
  const pending = create.isPending || amend.isPending;

  const save = async (valid: LawFormValues) => {
    setToConfirm(null);
    try {
      let id = law?.id;
      if (law) {
        const change = lawChange(law, valid);
        if (Object.keys(change).length > 0) {
          id = (await amend.mutateAsync({ id: law.id, change }))?.id;
        }
      } else id = (await create.mutateAsync(lawToCreate(valid)))?.id;
      toast.success(t('laws.form.saved'));
      if (id) onSaved(id);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
    }
  };
  const submit = form.handleSubmit((valid) => (valid.enforced ? setToConfirm(valid) : save(valid)));

  /** Another act measures other things: what no longer reads is dropped. */
  const changeAct = (next: string) => {
    const nextAct = catalogue.acts[next];
    if (!nextAct) return;
    form.setValue('act', next as LawFormValues['act']);
    form.setValue('conditions', keepKnown(form.getValues('conditions'), nextAct.attributes));
    if (!nextAct.lasts) form.setValue('graceMinutes', 0);
    if (nextAct.good !== act?.good) {
      // What punishes does not reward.
      form.setValue('steps', [
        { sanctions: [newSanction({ type: nextAct.good ? 'reward' : 'warning' })] },
      ]);
      return;
    }
    form.setValue(
      'steps',
      form.getValues('steps').map(({ sanctions }) => ({
        sanctions: sanctions.map((s) => (s.per in nextAct.attributes ? s : { ...s, per: '' })),
      })),
    );
  };

  const input = (
    field: 'startsAt' | 'endsAt' | 'graceMinutes' | 'memoryDays',
    type: 'number' | 'datetime-local',
    hint?: string,
    className?: string,
  ) => (
    <LabelledField
      id={`law-${field}`}
      label={t(
        field === 'memoryDays' && act?.good ? 'laws.form.goodMemoryDays' : `laws.form.${field}`,
      )}
      hint={hint}
      error={message(field)}
      className={className}
    >
      <Input
        id={`law-${field}`}
        type={type}
        aria-invalid={!!errors[field]}
        aria-describedby={`law-${field}-message`}
        {...form.register(field, { valueAsNumber: type === 'number' })}
      />
    </LabelledField>
  );
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
      <form onSubmit={(event) => void submit(event)} className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap gap-3">
          <LabelledField
            id="law-authority"
            label={t('laws.columns.authority')}
            error={message('authorityId')}
          >
            {law ? (
              <span className="text-sm">{text.authorityName(law.authorityId)}</span>
            ) : (
              <Controller
                control={form.control}
                name="authorityId"
                render={({ field }) => (
                  <OptionSelect<string>
                    size="default"
                    label={t('laws.columns.authority')}
                    value={field.value || undefined}
                    options={text.authorities.map((a) => ({ value: a.id, label: a.name }))}
                    onChange={(id) => {
                      field.onChange(id);
                      form.setValue('places', []);
                    }}
                    className="w-56"
                  />
                )}
              />
            )}
          </LabelledField>
          <LabelledField id="law-act" label={t('laws.columns.act')}>
            {law ? (
              <span className="text-sm">{text.act(law.act)}</span>
            ) : (
              <OptionSelect<string>
                size="default"
                label={t('laws.columns.act')}
                value={values.act}
                options={Object.keys(catalogue.acts).map((code) => ({
                  value: code,
                  label: text.act(code),
                }))}
                onChange={changeAct}
                className="w-56"
              />
            )}
          </LabelledField>
          <LabelledField
            id="law-subjects"
            label={t('laws.rules.subjects')}
            error={message('subjects')}
            className="min-w-56"
          >
            <Controller
              control={form.control}
              name="subjects"
              render={({ field }) => (
                <ChoiceField
                  id="law-subjects"
                  label={t('laws.rules.subjects')}
                  value={field.value}
                  options={LAW_SUBJECTS.map((s) => ({ value: s, label: t(`laws.subjects.${s}`) }))}
                  onChange={field.onChange}
                  invalid={!!errors.subjects}
                />
              )}
            />
          </LabelledField>
        </div>

        <LawWordsField form={form} languages={text.languages} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">{t('laws.columns.scope')}</legend>
          <Controller
            control={form.control}
            name="scope"
            render={({ field }) => (
              <OptionSelect<LawFormValues['scope']>
                size="default"
                label={t('laws.columns.scope')}
                value={field.value}
                options={(['all', 'only', 'except'] as const).map((s) => ({
                  value: s,
                  label: t(`laws.form.scopes.${s}`),
                }))}
                onChange={field.onChange}
                className="w-72"
              />
            )}
          />
          {values.scope !== 'all' && (
            <LabelledField id="law-places" label={t('laws.form.places')} error={message('places')}>
              <Controller
                control={form.control}
                name="places"
                render={({ field }) => (
                  <ChoiceField
                    id="law-places"
                    label={t('laws.form.places')}
                    value={field.value}
                    options={text.placesUnder(values.authorityId)}
                    onChange={field.onChange}
                    placeholder={t('laws.form.searchPlace')}
                    invalid={!!errors.places}
                  />
                )}
              />
            </LabelledField>
          )}
        </fieldset>

        <LawConditionsField form={form} catalogue={catalogue} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">
            {t(act?.good ? 'laws.rules.earns' : 'laws.rules.costs')}
          </legend>
          <p className="text-xs text-fg-3">
            {t(act?.good ? 'laws.form.rewardsHint' : 'laws.form.stepsHint')}
          </p>
          {steps.fields.map((row, i) => (
            <LawStepField
              key={row.id}
              form={form}
              catalogue={catalogue}
              step={i}
              last={i === steps.fields.length - 1}
              onRemove={steps.fields.length > 1 ? () => steps.remove(i) : undefined}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={steps.fields.length >= 10}
            onClick={() =>
              steps.append({ sanctions: [newSanction({ type: act?.good ? 'reward' : 'fine' })] })
            }
          >
            <PlusIcon />
            {t(act?.good ? 'laws.form.addGoodStep' : 'laws.form.addStep')}
          </Button>
          <div className="flex flex-wrap gap-3">
            {act?.lasts && input('graceMinutes', 'number', t('laws.form.graceHint'), 'w-64')}
            {input(
              'memoryDays',
              'number',
              t(act?.good ? 'laws.form.goodMemoryHint' : 'laws.form.memoryHint'),
              'w-64',
            )}
          </div>
        </fieldset>

        <LawExemptionsField form={form} catalogue={catalogue} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">{t('laws.form.application')}</legend>
          <LabelledField
            id="law-detections"
            label={t('laws.rules.detections')}
            hint={t('laws.form.detectionsHint')}
            error={message('detections')}
          >
            <Controller
              control={form.control}
              name="detections"
              render={({ field }) => (
                <ChoiceField
                  id="law-detections"
                  label={t('laws.rules.detections')}
                  value={field.value}
                  options={catalogue.detections.map(({ code, active }) => ({
                    value: code,
                    label: active
                      ? t(`laws.detections.${code}`)
                      : t('laws.form.notYet', { name: t(`laws.detections.${code}`) }),
                  }))}
                  onChange={field.onChange}
                />
              )}
            />
          </LabelledField>
          <div className="flex flex-wrap gap-3">
            {input('startsAt', 'datetime-local', t('laws.form.startsHint'), 'w-64')}
            {input('endsAt', 'datetime-local', t('laws.form.endsHint'), 'w-64')}
          </div>
          {lead ? (
            <div className="flex items-center gap-2">
              <Controller
                control={form.control}
                name="enforced"
                render={({ field }) => (
                  <Switch
                    id="law-enforced"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="law-enforced">{t('laws.form.enforced')}</Label>
            </div>
          ) : (
            <p className="text-xs text-fg-3">{t('laws.form.trialOnly')}</p>
          )}
        </fieldset>

        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {t('laws.form.save')}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('confirm.cancel')}
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3 rounded-lg border p-4">
          <h2 className="font-semibold">{t('laws.findings.title')}</h2>
          {review.data ? (
            <LawFindings findings={review.data.findings} />
          ) : (
            <p className="text-xs text-fg-3">{t('laws.findings.waiting')}</p>
          )}
        </section>
        <LawPreview key={values.act} act={values.act} rules={rulesToTry(values)} />
      </div>

      {toConfirm && (
        <WriteConfirm
          open
          title={t('laws.form.confirmTitle')}
          description={
            <>
              <p>{t('laws.form.confirmText')}</p>
              <LawRules law={asLaw(toConfirm)} />
              {!!review.data?.findings.length && <LawFindings findings={review.data.findings} />}
            </>
          }
          confirmLabel={t('laws.actions.enforce')}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => void save(toConfirm)}
          onCancel={() => setToConfirm(null)}
        />
      )}
    </div>
  );
}

/** What is about to be written, as `LawRules` reads a law. */
const asLaw = (form: LawFormValues): React.ComponentProps<typeof LawRules>['law'] => {
  const draft = lawToCreate(form);
  return {
    ...draft,
    subjects: form.subjects,
    scope: draft.scope ?? { type: 'all' },
    conditions: draft.conditions ?? [],
    exemptions: draft.exemptions ?? [],
    detections: draft.detections ?? ['auto'],
    graceMinutes: form.graceMinutes,
    memoryDays: form.memoryDays,
    enforced: form.enforced,
    startsAt: draft.startsAt ?? new Date().toISOString(),
    endsAt: draft.endsAt ?? null,
    repealedBy: null,
  };
};
