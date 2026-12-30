import { Link } from '@tanstack/react-router';
import type { Leg } from '@dyingstar-admin/contracts/universesimulator';
import { useTranslation } from 'react-i18next';
import { useMission } from '@/hooks/useMissions';
import { formatDistance } from '@/lib/format';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';

/** One stretch of a delivery: from where to where, and the mission that offers it. */
export function OrderLeg({ leg, from, to }: { leg: Leg; from: string; to: string }) {
  const { locale } = useNebulaText();
  const { t } = useTranslation();
  const reads = useAccess()({ service: 'mission', permission: 'mission.read' });
  return (
    <div className="border-l-2 border-line-strong pl-3 text-sm">
      <p className="flex justify-between gap-2">
        <span>{from === to ? to : `${from} → ${to}`}</span>
        <span className="shrink-0 text-xs text-fg-3">
          {t(`simulation.orders.legStatuses.${leg.status}`)}
        </span>
      </p>
      {leg.distanceM > 0 && (
        <p className="text-xs text-fg-3">{formatDistance(leg.distanceM, locale)}</p>
      )}
      {leg.lastError && <p className="text-xs text-amber-400">{leg.lastError}</p>}
      {reads && leg.missionId && <Carriers missionId={leg.missionId} />}
    </div>
  );
}

/** Who took the mission, and how far they are. */
function Carriers({ missionId }: { missionId: string }) {
  const { n } = useNebulaText();
  const { t } = useTranslation();
  const goTo = useView((s) => s.goTo);
  const { data } = useMission(missionId);
  if (!data) return null;
  const { mission, assignments, players, summary } = data;
  return (
    <div className="mt-1 flex flex-col gap-1">
      <Link
        to="/missions/$missionId"
        params={{ missionId }}
        className="truncate text-link hover:underline"
      >
        {mission.title}
      </Link>
      {assignments.length === 0 ? (
        <p className="text-xs text-fg-2">{n('delivery.nobody')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {assignments.map((a) => (
            <li key={a.id} className="flex justify-between gap-2">
              <button
                type="button"
                className="truncate text-link hover:underline"
                onClick={() =>
                  goTo({ kind: a.holderType === 'npc' ? 'npc' : 'player', id: a.playerId })
                }
              >
                {players[a.playerId] ?? n(`kinds.${a.holderType === 'npc' ? 'npc' : 'player'}`)}
              </button>
              <span className="shrink-0 text-xs text-fg-3">
                {t(`missions.assignmentStatus.${a.status}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {summary.active > 0 && (
        <p className="text-xs text-fg-2">
          {n('delivery.progress', { percent: Math.round(summary.progressBp / 100) })}
        </p>
      )}
    </div>
  );
}
