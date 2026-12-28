import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from 'lucide-react';
import { LawStateBadge } from '@/components/molecules/LawStateBadge';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { LawActions } from '@/components/organisms/LawActions';
import { LawFindings } from '@/components/organisms/LawFindings';
import { LawFigures } from '@/components/organisms/LawFigures';
import { LawOffences } from '@/components/organisms/LawOffences';
import { LawPreview } from '@/components/organisms/LawPreview';
import { LawRules } from '@/components/organisms/LawRules';
import { LawsTable } from '@/components/organisms/LawsTable';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Button } from '@/components/ui/button';
import { useLaw, useLawFindings, useLawVersions } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { ApiError } from '@/lib/api';
import { lawErrorKey } from '@/lib/lawErrors';

interface LawPageProps {
  lawId: string;
  onBack: () => void;
  onEdit: () => void;
  onCopy: () => void;
  onOpenLaw: (id: string) => void;
  onOpenPlayer: (id: string) => void;
}

/** One version of a law (ADR 0034): what it says, what it has done, its history, a try-out. */
export function LawPage({ lawId, onBack, onEdit, onCopy, onOpenLaw, onOpenPlayer }: LawPageProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const detail = useLaw(lawId);
  const law = detail.data?.law;
  const findings = useLawFindings().data?.items.find((f) => f.lawId === lawId)?.findings ?? [];
  const back = (
    <Button variant="outline" size="sm" onClick={onBack}>
      <ArrowLeftIcon />
      {t('laws.back')}
    </Button>
  );
  if (detail.isError) {
    const missing = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <ServicePageLayout title={t('laws.title')} actions={back}>
        <ServiceNotice message={t(missing ? 'laws.notFound' : lawErrorKey(detail.error))} />
      </ServicePageLayout>
    );
  }
  if (!detail.data || !law) return null;

  return (
    <ServicePageLayout
      title={text.local(law.title)}
      meta={
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-sm text-fg-3">
            <LawStateBadge law={law} />
            {t('laws.versionOf', { version: law.version })}
          </span>
          <p className="text-sm">{text.local(law.description)}</p>
        </div>
      }
      actions={
        <>
          {back}
          <LawActions law={law} onEdit={onEdit} onCopy={onCopy} onOpen={onOpenLaw} />
        </>
      }
    >
      {law.supersededBy && (
        <p className="flex items-center gap-2 text-sm text-fg-3">
          {t('laws.superseded')}
          <Button
            variant="outline"
            size="xs"
            onClick={() => law.supersededBy && onOpenLaw(law.supersededBy)}
          >
            {t('laws.openNext')}
          </Button>
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          {findings.length > 0 && (
            <section className="flex flex-col gap-3 rounded-lg border p-4">
              <h2 className="font-semibold">{t('laws.findings.title')}</h2>
              <LawFindings findings={findings} />
            </section>
          )}
          <section className="rounded-lg border p-4">
            <LawRules law={law} />
          </section>
        </div>
        <LawPreview
          key={law.id}
          act={law.act}
          rules={{
            act: law.act,
            conditions: law.conditions,
            steps: law.steps,
            graceMinutes: law.graceMinutes,
          }}
        />
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('laws.figures.title')}</h2>
        <LawFigures figures={detail.data.figures} />
      </section>
      <LawLine
        key={law.lineId}
        lineId={law.lineId}
        lawId={law.id}
        onOpenLaw={onOpenLaw}
        onOpenPlayer={onOpenPlayer}
      />
    </ServicePageLayout>
  );
}

/** What all the versions of a law share: its offences and its history. */
function LawLine({
  lineId,
  lawId,
  onOpenLaw,
  onOpenPlayer,
}: { lineId: string } & Pick<LawPageProps, 'lawId' | 'onOpenLaw' | 'onOpenPlayer'>) {
  const { t } = useTranslation();
  const versions = useLawVersions(lineId);
  const [page, setPage] = useState(1);
  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('laws.tabs.offences')}</h2>
        <LawOffences
          filter={{ lineId }}
          page={page}
          onPageChange={setPage}
          onOpenPlayer={onOpenPlayer}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('laws.history')}</h2>
        <LawsTable
          label={t('laws.history')}
          laws={versions.data?.items ?? []}
          current={lawId}
          onOpen={onOpenLaw}
        />
      </section>
    </>
  );
}
