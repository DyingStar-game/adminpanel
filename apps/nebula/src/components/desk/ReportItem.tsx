import { useTranslation } from 'react-i18next';
import type { ReportView } from '@dyingstar-admin/contracts/social';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';

/** One report: why, by whom, when, and what they wrote. */
export function ReportItem({
  report,
  mine,
  checked,
  onCheck,
}: {
  report: ReportView;
  /** At the level of the person: others may only be read. */
  mine: boolean;
  checked: boolean;
  onCheck: (checked: boolean) => void;
}) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const facts = [
    report.reporterId
      ? (report.reporterName ?? report.reporterId.slice(0, 8))
      : t('moderation.system'),
    ago(report.createdAt, locale),
    ...(report.status === 'reviewing' ? [n('desk.claimed')] : []),
    ...(mine ? [] : [n('desk.level', { level: t(`moderation.escalation.${report.escalation}`) })]),
  ];
  return (
    <label className="flex items-start gap-2.5 text-sm">
      <input
        type="checkbox"
        className="mt-1 accent-primary"
        checked={checked}
        disabled={!mine}
        onChange={(event) => onCheck(event.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block">{t(`moderation.reason.${report.reason}`)}</span>
        {report.message && (
          <span className="block whitespace-pre-wrap text-fg-2">{report.message}</span>
        )}
        <span className="block text-xs text-fg-3">{facts.join(' · ')}</span>
      </span>
    </label>
  );
}
