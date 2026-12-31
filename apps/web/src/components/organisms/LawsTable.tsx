import { useTranslation } from 'react-i18next';
import { TriangleAlertIcon } from 'lucide-react';
import type { Law, LawFinding } from '@dyingstar-admin/contracts/law';
import { DataTable } from '@/components/molecules/DataTable';
import { LawStateBadge } from '@/components/molecules/LawStateBadge';
import { useLawText } from '@/hooks/useLawText';
import { formatDateTime } from '@/lib/format';

interface LawsTableProps {
  laws: Law[];
  /** Accessible name; the section's title by default. */
  label?: string;
  /** What does not hold together, by law; left out in a history. */
  findings?: { lawId: string; findings: LawFinding[] }[] | undefined;
  onOpen: (id: string) => void;
  /** The version on screen, in a law's history. */
  current?: string;
}

/** Laws, or the versions of one, a row each. */
export function LawsTable({ laws, label, findings, onOpen, current }: LawsTableProps) {
  const { t, i18n } = useTranslation();
  const text = useLawText();
  return (
    <DataTable<Law>
      label={label ?? t('laws.title')}
      rows={laws}
      rowKey={(l) => l.id}
      empty={t('laws.none')}
      onPick={(l) => onOpen(l.id)}
      picked={(l) => l.id === current}
      columns={[
        { key: 'title', header: t('laws.columns.title'), cell: (l) => text.local(l.title) },
        {
          key: 'state',
          header: t('laws.columns.state'),
          cell: (l) => {
            const count = findings?.find((f) => f.lawId === l.id)?.findings.length;
            return (
              <span className="inline-flex items-center gap-2">
                <LawStateBadge law={l} />
                {!!count && (
                  <span
                    className="inline-flex items-center gap-1 text-xs text-primary"
                    title={t('laws.findings.count', { count })}
                  >
                    <TriangleAlertIcon
                      aria-label={t('laws.findings.count', { count })}
                      className="size-3.5"
                    />
                    {count}
                  </span>
                )}
              </span>
            );
          },
        },
        { key: 'act', header: t('laws.columns.act'), cell: (l) => text.act(l.act) },
        {
          key: 'authority',
          header: t('laws.columns.authority'),
          cell: (l) => text.authorityName(l.authorityId),
        },
        { key: 'scope', header: t('laws.columns.scope'), cell: (l) => text.scope(l) },
        {
          key: 'version',
          header: t('laws.columns.version'),
          cell: (l) => l.version,
          className: 'text-right tabular-nums',
        },
        {
          key: 'since',
          header: t('laws.columns.since'),
          cell: (l) => formatDateTime(l.startsAt, i18n.language),
          className: 'whitespace-nowrap',
        },
      ]}
    />
  );
}
