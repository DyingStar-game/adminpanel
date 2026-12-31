import { useInterventions } from '~/hooks/useNpcWatch';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { ListPanel } from './ListPanel';
import { ForbiddenWords } from './ForbiddenWords';
import { InterventionLine } from './InterventionLine';

/** Watching over the NPCs: what none may say, and everything that was done to them. */
export function NpcWatchPanel({ world }: { world: World }) {
  const { n } = useNebulaText();
  const select = useView((s) => s.select);
  const { data } = useInterventions();
  const names = new Map(world.marks.filter((m) => m.kind === 'npc').map((m) => [m.id, m.name]));
  return (
    <ListPanel title={n('watch.title')}>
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
    </ListPanel>
  );
}
