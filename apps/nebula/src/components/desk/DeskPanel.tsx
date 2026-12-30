import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { DESKS, type DeskId } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { LIST_PLACE, Panel } from '../Panel';
import { ToolLink } from '../ToolLink';
import { CaseList } from './CaseList';
import { PlaceNameList } from './PlaceNameList';
import { SanctionList } from './SanctionList';

/** What waits for someone, handled one after the other without leaving the map. */
export function DeskPanel({ desk, bodies }: { desk: DeskId; bodies: readonly Body[] }) {
  const { n } = useNebulaText();
  const access = useAccess();
  const { openDesk, bodyId } = useView();
  const desks = DESKS.filter(access);
  const shown = desks.find((d) => d.desk === desk);
  return (
    <Panel aria-label={n('attention.title')} className={LIST_PLACE}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{n('attention.title')}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('desk.close')}
          title={n('desk.close')}
          onClick={() => openDesk(null)}
        >
          <XIcon />
        </Button>
      </div>
      <div role="group" aria-label={n('desk.which')} className="flex flex-wrap gap-1">
        {desks.map(({ desk: id, icon: Icon, label }) => (
          <Button
            key={id}
            size="sm"
            variant={id === desk ? 'secondary' : 'ghost'}
            aria-pressed={id === desk}
            onClick={() => openDesk(id)}
          >
            <Icon aria-hidden />
            {n(label)}
          </Button>
        ))}
      </div>
      {shown?.desk === 'reports' && <CaseList />}
      {shown?.desk === 'placeNames' && <PlaceNameList bodies={bodies} />}
      {shown?.desk === 'sanctions' && <SanctionList />}
      {shown && (
        <Button variant="ghost" size="sm" className="self-start text-fg-2" asChild>
          <ToolLink tool={shown} bodyId={bodyId ?? undefined}>
            {n('desk.all')}
          </ToolLink>
        </Button>
      )}
    </Panel>
  );
}
