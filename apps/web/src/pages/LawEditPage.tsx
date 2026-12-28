import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { LawForm } from '@/components/organisms/LawForm';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useJurisdictions, useLaw, useLawCatalogue, usePowers } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { lawErrorKey } from '@/lib/lawErrors';
import { emptyLaw, lawToForm } from '@/lib/laws';
import { LAW_TEMPLATES, lawFromTemplate, type LawTemplate } from '@/lib/lawTemplates';

interface LawEditPageProps {
  /** The law amended. */
  lawId?: string | undefined;
  /** The law a new one copies. */
  fromId?: string | undefined;
  onSaved: (id: string) => void;
  onCancel: () => void;
}

/** Writes a law, from scratch, from a ready-made one or from another; or amends one (ADR 0034). */
export function LawEditPage({ lawId, fromId, onSaved, onCancel }: LawEditPageProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const lead = useCan()('law.enforce');
  const catalogue = useLawCatalogue();
  const places = useJurisdictions();
  const powers = usePowers();
  const source = useLaw(lawId ?? fromId);
  const [template, setTemplate] = useState<LawTemplate | null>(null);

  const title = t(lawId ? 'laws.editTitle' : 'laws.newTitle');
  const error = catalogue.error ?? places.error ?? powers.error ?? source.error;
  if (error) {
    return (
      <ServicePageLayout title={title}>
        <ServiceNotice message={t(lawErrorKey(error))} />
      </ServicePageLayout>
    );
  }
  if (!catalogue.data || !places.data || !powers.data) return null;
  if ((lawId ?? fromId) && !source.data) return null;
  const law = source.data?.law ?? null;
  const authorityId = text.topAuthority ?? '';
  const initial = law
    ? { ...lawToForm(law), ...(lawId ? {} : { enforced: false, endsAt: '' }) }
    : template
      ? lawFromTemplate(template, authorityId)
      : emptyLaw(authorityId);

  if (lawId && law && (law.supersededBy || (law.enforced && !lead))) {
    return (
      <ServicePageLayout title={title}>
        <ServiceNotice message={t(law.supersededBy ? 'laws.superseded' : 'laws.leadOnly')} />
      </ServicePageLayout>
    );
  }

  return (
    <ServicePageLayout
      title={title}
      meta={<p className="text-sm text-fg-3">{t(lawId ? 'laws.editLead' : 'laws.newLead')}</p>}
    >
      {!law && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{t('laws.templates.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {LAW_TEMPLATES.map((name) => (
              <Button
                key={name}
                size="sm"
                variant={template === name ? 'default' : 'outline'}
                aria-pressed={template === name}
                onClick={() => setTemplate(template === name ? null : name)}
              >
                {t(`laws.templates.${name}`)}
              </Button>
            ))}
          </div>
        </section>
      )}
      <LawForm
        key={law?.id ?? template ?? 'empty'}
        catalogue={catalogue.data}
        initial={initial}
        law={lawId ? law : null}
        onSaved={onSaved}
        onCancel={onCancel}
      />
    </ServicePageLayout>
  );
}
