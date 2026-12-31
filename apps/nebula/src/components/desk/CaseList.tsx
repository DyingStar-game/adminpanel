import { useTranslation } from 'react-i18next';
import { useReportCases } from '~/hooks/useDesk';
import { useNebulaText } from '~/i18n';
import { reasonsOf } from '~/lib/reports';
import { useView } from '~/stores/view';
import { DeskNote } from './DeskNote';
import { DeskRow } from './DeskRow';

/** Who is reported, the most reported first: one decides on a person, not on a message. */
export function CaseList() {
  const { n } = useNebulaText();
  const { t } = useTranslation();
  const { selection, select } = useView();
  const { data, isError } = useReportCases();
  return (
    <>
      <DeskNote failed={isError} empty={data?.cases.length === 0} none={n('desk.noReport')} />
      <ul className="-mr-2 min-h-0 overflow-y-auto pr-2">
        {data?.cases.map((of) => (
          <li key={of.id}>
            <DeskRow
              title={of.name ?? of.id.slice(0, 8)}
              detail={reasonsOf(of)
                .map(({ reason }) => t(`moderation.reason.${reason}`))
                .join(', ')}
              aside={n('desk.reports', { count: of.count })}
              picked={selection?.id === of.id}
              onPick={() => select({ kind: 'report', id: of.id })}
            />
          </li>
        ))}
      </ul>
      {data && !data.complete && (
        <p className="text-xs text-fg-3">{n('desk.partial', { count: data.total })}</p>
      )}
    </>
  );
}
