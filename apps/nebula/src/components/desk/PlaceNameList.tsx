import { useTranslation } from 'react-i18next';
import { isoOfUnix } from '@/lib/discoveries';
import { useOpenName, usePendingNames } from '~/hooks/useDesk';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';
import { DeskNote } from './DeskNote';
import { DeskRow } from './DeskRow';

/** The names players proposed for what they discovered; each opens over its place. */
export function PlaceNameList({ bodies }: { bodies: readonly Body[] }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const selection = useView((s) => s.selection);
  const open = useOpenName(bodies);
  const { data, isError } = usePendingNames();
  const names = data?.discoveries ?? [];
  return (
    <>
      <DeskNote failed={isError} empty={data?.total === 0} none={n('desk.noName')} />
      <ul className="-mr-2 min-h-0 overflow-y-auto pr-2">
        {names.map((row) => {
          const d = row.object_data;
          const since = isoOfUnix(d.proposed_at);
          return (
            <li key={row.uuid}>
              <DeskRow
                title={d.proposed_name}
                detail={[
                  t(`exploration.names.kinds.${d.place_kind}` as never, {
                    defaultValue: d.place_kind,
                  }),
                  d.discoverer_name,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                aside={since && ago(since, locale)}
                picked={selection?.id === row.uuid}
                onPick={() => open(row)}
              />
            </li>
          );
        })}
      </ul>
      {data && data.total > names.length && (
        <p className="text-xs text-fg-3">{n('desk.later', { count: data.total - names.length })}</p>
      )}
    </>
  );
}
