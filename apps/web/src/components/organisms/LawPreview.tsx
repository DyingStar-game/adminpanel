import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { LawCondition } from '@dyingstar-admin/contracts/law';
import { ChoiceField } from '@/components/molecules/ChoiceField';
import { LabelledField } from '@/components/molecules/LabelledField';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLawCatalogue, useTryLaw } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import { attributesUsed, valuesUsed, type TryableRules } from '@/lib/laws';

interface TryForm {
  measures: Record<string, string | string[]>;
  repeat: number;
}

interface LawPreviewProps {
  /** The act judged, which decides what there is to fill. */
  act: string;
  /** The rules as they stand; null while what is being written does not read. */
  rules: TryableRules | null;
}

/** Tries a law, written or not yet, on an example: whether it applies and what it costs. */
export function LawPreview({ act, rules }: LawPreviewProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const used = rules ? attributesUsed(rules) : new Set<string>();
  // What is known of players is long: only what the law looks at.
  const judged = useLawCatalogue().data?.acts[act];
  const attributes = Object.entries(judged?.attributes ?? {}).filter(
    ([name, { about }]) => about !== 'player' || used.has(name),
  );
  const attempt = useTryLaw();
  const form = useForm<TryForm>({ defaultValues: { measures: {}, repeat: 1 } });

  const submit = form.handleSubmit(({ measures, repeat }) => {
    if (!rules) return;
    const given: Record<string, number | string | string[]> = {};
    for (const [name, { type }] of attributes) {
      const raw = measures[name];
      if (Array.isArray(raw)) given[name] = raw;
      const value = typeof raw === 'string' ? raw.trim() : '';
      if (value) given[name] = type === 'number' ? Number(value) : value;
    }
    attempt.mutate({ ...rules, measures: given, repeat: Math.max(1, repeat || 1) });
  });
  const result = attempt.data;

  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="font-semibold">{t('laws.try.title')}</h2>
      <p className="text-xs text-fg-3">{t('laws.try.lead')}</p>
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
        {attributes.map(([name, { type, choices, suggestions, zones }]) => {
          const label = text.attribute(act, name);
          const unit = text.unit(act, name);
          const id = `try-${name}`;
          return (
            <LabelledField key={name} id={id} label={unit ? `${label} (${unit})` : label}>
              {zones ? (
                <Controller
                  control={form.control}
                  name={`measures.${name}`}
                  render={({ field }) => (
                    <ChoiceField
                      id={id}
                      label={label}
                      value={Array.isArray(field.value) ? field.value : []}
                      options={[
                        ...new Set([
                          ...(suggestions ?? []),
                          ...valuesUsed((rules?.conditions ?? []) as LawCondition[], name),
                        ]),
                      ].map((v) => ({ value: v, label: text.value(v) }))}
                      onChange={field.onChange}
                    />
                  )}
                />
              ) : choices ? (
                <Controller
                  control={form.control}
                  name={`measures.${name}`}
                  render={({ field }) => (
                    <OptionSelect<string>
                      size="default"
                      label={label}
                      value={typeof field.value === 'string' ? field.value : undefined}
                      options={choices.map((c) => ({ value: c, label: text.value(c) }))}
                      onChange={field.onChange}
                      className="w-full"
                    />
                  )}
                />
              ) : (
                <Input
                  id={id}
                  type={type === 'number' ? 'number' : 'text'}
                  step="any"
                  placeholder={suggestions?.[0]}
                  {...form.register(`measures.${name}`)}
                />
              )}
            </LabelledField>
          );
        })}
        <LabelledField
          id="try-repeat"
          label={t(judged?.good ? 'laws.try.goodRepeat' : 'laws.try.repeat')}
          hint={t('laws.try.repeatHint')}
        >
          <Input
            id="try-repeat"
            type="number"
            min={1}
            max={100}
            {...form.register('repeat', { valueAsNumber: true })}
          />
        </LabelledField>
        <Button type="submit" variant="outline" disabled={!rules || attempt.isPending}>
          {t('laws.try.action')}
        </Button>
        {!rules && <p className="text-xs text-fg-3">{t('laws.try.incomplete')}</p>}
      </form>
      {attempt.error && (
        <ServiceNotice
          message={
            attempt.error instanceof ApiError ? attempt.error.message : t('laws.unavailable')
          }
        />
      )}
      {result && (
        <div role="status" className="flex flex-col gap-1 text-sm">
          {result.applies ? (
            <>
              <p className="font-semibold">
                {t(judged?.good ? 'laws.try.goodDeed' : 'laws.try.offence')}
              </p>
              <ul>
                {result.sanctions.some((s) => s.type === 'warning') && (
                  <li>{t('laws.sanction.warning')}</li>
                )}
                {result.fine > 0 && (
                  <li>{t('laws.sanction.fine', { amount: text.number(result.fine) })}</li>
                )}
                {result.reward > 0 && (
                  <li>{t('laws.sanction.reward', { amount: text.number(result.reward) })}</li>
                )}
                {Object.entries(result.praise).map(([domain, points]) => (
                  <li key={domain}>
                    {t('laws.sanction.praise', { count: points, domain: text.domain(domain) })}
                  </li>
                ))}
                {Object.entries(result.standing).map(([domain, points]) => (
                  <li key={domain}>
                    {t('laws.sanction.standing', { count: points, domain: text.domain(domain) })}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>{t(judged?.good ? 'laws.try.noGoodDeed' : 'laws.try.noOffence')}</p>
          )}
        </div>
      )}
    </section>
  );
}
