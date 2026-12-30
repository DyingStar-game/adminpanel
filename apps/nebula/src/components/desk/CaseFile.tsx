import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import type { ReportCase } from '@dyingstar-admin/contracts/social';
import { SanctionDialog } from '@/components/organisms/SanctionDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { isMine } from '~/lib/reports';
import { useView } from '~/stores/view';
import { Sheet } from '../sheets/Sheet';
import { CaseActions } from './CaseActions';
import { PlayerPast } from './PlayerPast';
import { ReportItem } from './ReportItem';

/** Who is reported: their past, each report, and what one decides. */
export function CaseFile({ of, world }: { of: ReportCase; world: World }) {
  const { n } = useNebulaText();
  const can = useCan();
  const { goTo } = useView.getState();
  const [left, setLeft] = useState<readonly number[]>([]);
  const [sanctioning, setSanctioning] = useState(false);
  const player = of.targetType === 'player';
  const name = of.name ?? of.id.slice(0, 8);
  const onMap = world.marks.some((m) => m.id === of.id);
  const chosen = of.reports.filter((r) => isMine(r, can) && !left.includes(r.id));
  return (
    <>
      <Sheet
        kind={n('tools.reports')}
        title={name}
        sentence={n('desk.against', { count: of.count })}
        actions={
          <>
            {player && (
              <Button size="sm" variant="outline" onClick={() => setSanctioning(true)}>
                {n('player.sanction')}
              </Button>
            )}
            {onMap && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => goTo({ kind: 'report', id: of.id }, 'players')}
              >
                {n('desk.locate')}
              </Button>
            )}
            {player ? (
              <Button size="sm" variant="ghost" asChild>
                <Link to="/players/$playerId" params={{ playerId: of.id }}>
                  {n('player.page')}
                </Link>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => goTo({ kind: 'corporation', id: of.id })}
              >
                {n('corporation.see')}
              </Button>
            )}
          </>
        }
      >
        {player && <PlayerPast playerId={of.id} />}
        <ul className="flex flex-col gap-3">
          {of.reports.map((report) => (
            <li key={report.id}>
              <ReportItem
                report={report}
                mine={isMine(report, can)}
                checked={chosen.includes(report)}
                onCheck={(checked) =>
                  setLeft(checked ? left.filter((id) => id !== report.id) : [...left, report.id])
                }
              />
            </li>
          ))}
        </ul>
        {of.count > of.reports.length && (
          <p className="text-xs text-fg-3">
            {n('desk.later', { count: of.count - of.reports.length })}
          </p>
        )}
        <CaseActions reports={chosen} name={name} />
      </Sheet>
      {sanctioning && (
        <SanctionDialog playerId={of.id} playerName={name} onClose={() => setSanctioning(false)} />
      )}
    </>
  );
}
