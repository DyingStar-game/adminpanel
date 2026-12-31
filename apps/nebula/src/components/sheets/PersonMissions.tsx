import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useMissionsOf } from '~/hooks/usePeople';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';

/** The missions someone took: how each went, and whether it was paid. */
export function PersonMissions({ id }: { id: string }) {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const { data, isError } = useMissionsOf(id);
  if (isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!data) return null;
  if (data.total === 0) return <p className="text-sm text-fg-2">{n('person.noMission')}</p>;
  return (
    <>
      <ul className="flex flex-col gap-2.5 text-sm">
        {data.missions.map(({ assignment: a, mission }) => {
          const unpaid =
            !a.rewardSettled && ['completed', 'partially_completed'].includes(a.status);
          return (
            <li key={a.id}>
              <Link
                to="/missions/$missionId"
                params={{ missionId: a.missionId }}
                className="block truncate hover:underline"
              >
                {mission?.title ?? a.missionId.slice(0, 8)}
              </Link>
              <span className="text-xs text-fg-3">
                {t(`missions.assignmentStatus.${a.status}`)} · {ago(a.acceptedAt, locale)}
                {unpaid && <span className="text-amber-400"> · {n('person.unpaid')}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {data.total > data.missions.length && (
        <p className="text-xs text-fg-3">
          {n('desk.later', { count: data.total - data.missions.length })}
        </p>
      )}
    </>
  );
}
