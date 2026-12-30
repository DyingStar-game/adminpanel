import { cn } from '@/lib/cn';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import type { Network } from '~/lib/marks';
import { SUBJECTS } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { DockTools } from './DockTools';
import { Panel } from './Panel';
import { TimeBar } from './TimeBar';

/**
 * The subjects, one at a time, and over them what the chosen one offers, as in a management game.
 * A subject shows only if the account may read it, or a tool of it.
 */
export function SubjectDock({
  bodyId,
  network,
}: {
  /** None when the map cannot be read: people are still acted on by their name. */
  bodyId: string | undefined;
  network?: Network | undefined;
}) {
  const { n } = useNebulaText();
  const access = useAccess();
  const { subject, setSubject, moment } = useView();
  return (
    <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2 *:pointer-events-auto">
      {moment && <TimeBar moment={moment} network={network} />}
      <DockTools bodyId={bodyId} />
      <Panel aria-label={n('subjects.label')} className="relative flex gap-0.5 p-1">
        {SUBJECTS.filter((s) => access(s) || s.tools.some(access)).map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === subject}
            onClick={() => setSubject(id)}
            className={cn(
              'flex w-20 flex-col items-center gap-1 rounded-lg py-1.5 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              id === subject ? 'bg-link text-background font-medium' : 'text-fg-2 hover:bg-white/5',
            )}
          >
            <Icon size={22} strokeWidth={1.6} aria-hidden />
            {n(`subjects.${id}`)}
          </button>
        ))}
      </Panel>
    </div>
  );
}
