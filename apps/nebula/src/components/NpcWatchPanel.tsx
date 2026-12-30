import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInterventions } from '~/hooks/useNpcWatch';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { ForbiddenWords } from './ForbiddenWords';
import { InterventionLine } from './InterventionLine';
import { LIST_PLACE, Panel } from './Panel';

/** Watching over the NPCs: what none may say, and everything that was done to them. */
export function NpcWatchPanel({ world }: { world: World }) {
  const { n } = useNebulaText();
  const { openDesk, select } = useView();
  const { data } = useInterventions();
  const names = new Map(world.marks.filter((m) => m.kind === 'npc').map((m) => [m.id, m.name]));
  return (
    <Panel aria-label={n('watch.title')} className={LIST_PLACE}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{n('watch.title')}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('sheet.close')}
          title={n('sheet.close')}
          onClick={() => openDesk(null)}
        >
          <XIcon />
        </Button>
      </div>
      <ForbiddenWords />
      <h3 className="text-sm font-semibold">{n('watch.interventions')}</h3>
      {data?.items.length === 0 && <p className="text-sm text-fg-2">{n('watch.noIntervention')}</p>}
      <ul className="-mr-2 min-h-24 overflow-y-auto pr-2">
        {data?.items.map((entry) => (
          <li key={String(entry.id)}>
            <button
              type="button"
              onClick={() => select({ kind: 'npc', id: entry.npcId })}
              className="w-full rounded-md px-2 py-1.5 text-left hover:bg-white/5"
            >
              <InterventionLine
                entry={entry}
                on={names.get(entry.npcId) ?? entry.npcId.slice(0, 8)}
              />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
