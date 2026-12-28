import { useTranslation } from 'react-i18next';
import type { Figures } from '@dyingstar-admin/contracts/law';
import { DataTable } from '@/components/molecules/DataTable';
import { useLawText } from '@/hooks/useLawText';

/** What a law has done over all its versions, by what became of the offences. */
export function LawFigures({ figures }: { figures: Figures[] }) {
  const { t } = useTranslation();
  const text = useLawText();
  const right = 'text-right tabular-nums';
  return (
    <DataTable<Figures>
      label={t('laws.figures.title')}
      rows={figures}
      rowKey={(f) => `${f.status}-${f.enforced}`}
      empty={t('laws.figures.none')}
      columns={[
        {
          key: 'status',
          header: t('laws.offences.status'),
          cell: (f) => t(`laws.offences.statuses.${f.status}`),
        },
        {
          key: 'offences',
          header: t('laws.tabs.offences'),
          cell: (f) => text.number(f.offences),
          className: right,
        },
        {
          key: 'players',
          header: t('laws.figures.players'),
          cell: (f) => text.number(f.players),
          className: right,
        },
        {
          key: 'due',
          header: t('laws.figures.due'),
          cell: (f) => text.number(f.fineDue),
          className: right,
        },
        {
          key: 'debited',
          header: t('laws.figures.debited'),
          cell: (f) => text.number(f.fineDebited),
          className: right,
        },
      ]}
    />
  );
}
