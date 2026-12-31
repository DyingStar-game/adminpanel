import { HistoryIcon } from 'lucide-react';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { PAST_PERIODS } from '~/lib/past';
import { subjectOf } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { DockIcon } from './DockIcon';
import { LayerPicker } from './LayerPicker';
import { MoreTools } from './MoreTools';
import { Panel } from './Panel';
import { ToolLink } from './ToolLink';

/** What the subject at hand offers, over its bar: what the map shows, then the screens. */
export function DockTools({ bodyId }: { bodyId: string | undefined }) {
  const { n } = useNebulaText();
  const access = useAccess();
  const subject = subjectOf(useView((s) => s.subject));
  const tools = subject.tools.filter((tool) => access(tool) && (bodyId || !tool.ofBody));
  const aside = tools.filter((t) => t.aside);
  // One alone is as well in the row.
  const more = aside.length > 1 ? aside : [];
  const { moment, goBack, desk, openDesk } = useView();
  // What the map shows needs a map.
  const layers = (bodyId ? (subject.layers ?? []) : []).filter(
    (l) => access(l) && !(moment && l.live),
  );
  const past = bodyId && subject.past && access(subject);
  if (tools.length === 0 && layers.length === 0 && !past) return null;
  return (
    <Panel
      aria-label={n('subjects.tools', { subject: n(`subjects.${subject.id}`) })}
      className="relative flex items-center gap-0.5 p-1"
    >
      <LayerPicker layers={layers} />
      {past && (
        <DockIcon icon={HistoryIcon} label={n('past.goBack')} active={!!moment}>
          <button
            type="button"
            aria-pressed={!!moment}
            onClick={() => goBack(moment ? null : { days: PAST_PERIODS[1], frame: null })}
          />
        </DockIcon>
      )}
      {(past || layers.length > 0) && tools.length > 0 && (
        <span aria-hidden className="mx-1 h-6 w-px bg-line-strong" />
      )}
      {tools
        .filter((tool) => !more.includes(tool))
        .map(({ icon, label, ...tool }) => (
          <DockIcon
            key={label}
            icon={icon}
            label={n(label)}
            active={!!tool.desk && desk === tool.desk}
          >
            {tool.desk ? (
              <button
                type="button"
                aria-pressed={desk === tool.desk}
                onClick={() => openDesk(desk === tool.desk ? null : (tool.desk ?? null))}
              />
            ) : (
              <ToolLink tool={{ icon, label, ...tool }} bodyId={bodyId} />
            )}
          </DockIcon>
        ))}
      {more.length > 0 && <MoreTools tools={more} bodyId={bodyId} />}
    </Panel>
  );
}
