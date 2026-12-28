import { useState } from 'react';
import { type FieldErrors, type UseFormReturn, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LabelledField } from '@/components/molecules/LabelledField';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { untranslated, type FormError, type LawForm } from '@/lib/laws';

interface LawWordsFieldProps {
  form: UseFormReturn<LawForm>;
  /** The viewer's first. */
  languages: { code: string; name: string }[];
}

/**
 * What players read, a tab for each language `law` knows, the viewer's first. One is enough: the
 * others say they are still to translate.
 */
export function LawWordsField({ form, languages }: LawWordsFieldProps) {
  const { t } = useTranslation();
  const words = useWatch({ control: form.control, name: 'words' });
  const errors = form.formState.errors.words as
    Record<string, FieldErrors<{ title: string; description: string }>> | undefined;
  const [chosen, setChosen] = useState<string>();
  const language = chosen ?? languages[0]?.code ?? '';

  const message = (code: string, part: 'title' | 'description') => {
    const error = errors?.[code]?.[part]?.message as FormError | undefined;
    return error && t(`laws.form.errors.${error}`);
  };
  const props = (code: string, part: 'title' | 'description') => ({
    id: `law-${part}-${code}`,
    lang: code,
    'aria-invalid': !!message(code, part),
    'aria-describedby': `law-${part}-${code}-message`,
    ...form.register(`words.${code}.${part}`),
  });

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">{t('laws.form.words')}</legend>
      <Tabs value={language} onValueChange={setChosen}>
        <TabsList aria-label={t('laws.form.languages')}>
          {languages.map(({ code, name }) => (
            <TabsTrigger key={code} value={code} className="px-3">
              {name}
              {errors?.[code] ? (
                <span className="text-2xs text-destructive">{t('laws.form.toFix')}</span>
              ) : (
                untranslated(words, code) && (
                  <span className="text-2xs text-fg-3">{t('laws.form.toTranslate')}</span>
                )
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {languages.map(({ code }) => (
          <TabsContent key={code} value={code} className="flex flex-col gap-3 pt-2">
            <LabelledField
              id={`law-title-${code}`}
              label={t('laws.form.title')}
              error={message(code, 'title')}
            >
              <Input {...props(code, 'title')} />
            </LabelledField>
            <LabelledField
              id={`law-description-${code}`}
              label={t('laws.form.description')}
              error={message(code, 'description')}
            >
              <Textarea rows={3} {...props(code, 'description')} />
            </LabelledField>
          </TabsContent>
        ))}
      </Tabs>
    </fieldset>
  );
}
