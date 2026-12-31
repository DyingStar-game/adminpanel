import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { LawActions } from '@/components/organisms/LawActions';
import { LawFindings } from '@/components/organisms/LawFindings';
import { LawRules } from '@/components/organisms/LawRules';
import { Button } from '@/components/ui/button';
import { useLaw, useLawFindings, useOffences } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { lawErrorKey } from '@/lib/lawErrors';
import { lawState } from '@/lib/laws';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { OffenceLines } from '../OffenceLines';
import { Sheet } from './Sheet';

/** Offences shown in a law's sheet: the last ones. */
const LAST = 5;

/** A law: what it says in sentences, what it has done, and changing it. */
export function LawSheet({ id }: { id: string }) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const text = useLawText();
  const navigate = useNavigate();
  const { select, goTo } = useView.getState();
  const { data, error } = useLaw(id);
  const law = data?.law;
  const offences = useOffences({ lineId: law?.lineId ?? id }, 1);
  const wrong = useLawFindings().data?.items.find((i) => i.lawId === id)?.findings ?? [];
  if (!data || !law)
    return <Sheet kind={n('kinds.law')} title="…" sentence={error ? t(lawErrorKey(error)) : ''} />;
  const sum = (of: 'offences' | 'fineDebited') =>
    data.figures.reduce((total, f) => total + f[of], 0);
  const power = { kind: 'power', id: law.authorityId } as const;
  const { supersededBy } = law;
  return (
    <Sheet
      wide
      kind={`${n('kinds.law')} · ${t(`laws.state.${lawState(law)}`)}`}
      title={text.local(law.title)}
      sentence={text.local(law.description)}
      figures={[
        { value: text.number(sum('offences')), label: n('law.offences') },
        { value: text.number(sum('fineDebited')), label: n('law.taken') },
      ]}
      actions={
        <LawActions
          law={law}
          onEdit={() => void navigate({ to: '/laws/$lawId/edit', params: { lawId: id } })}
          onCopy={() => void navigate({ to: '/laws/new', search: { from: id } })}
          onOpen={(next) => select({ kind: 'law', id: next })}
        />
      }
      footer={
        <span className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="text-link hover:underline" onClick={() => goTo(power)}>
            {text.authorityName(law.authorityId)}
          </button>
          {t('laws.versionOf', { version: law.version })}
        </span>
      }
    >
      {supersededBy && (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() => select({ kind: 'law', id: supersededBy })}
        >
          {t('laws.superseded')} {t('laws.openNext')}
        </Button>
      )}
      {wrong.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t('laws.findings.title')}</h3>
          <LawFindings findings={wrong} />
        </section>
      )}
      <LawRules law={law} />
      {offences.data && offences.data.items.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{n('law.last')}</h3>
          <OffenceLines offences={offences.data.items.slice(0, LAST)} />
        </section>
      )}
    </Sheet>
  );
}
