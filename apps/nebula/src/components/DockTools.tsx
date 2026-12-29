import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { subjectOf } from '~/lib/subjects';
import { useView } from '~/stores/view';
import { DockIcon } from './DockIcon';
import { LayerPicker } from './LayerPicker';
import { Panel } from './Panel';
import { ToolLink } from './ToolLink';

/** What the subject at hand offers, over its bar: what the map shows, then the screens. */
export function DockTools({ bodyId }: { bodyId: string }) {
  const { n } = useNebulaText();
  const access = useAccess();
  const subject = subjectOf(useView((s) => s.subject));
  const tools = subject.tools.filter(access);
  const layers = (subject.layers ?? []).filter(access);
  if (tools.length === 0 && layers.length === 0) return null;
  return (
    <Panel
      aria-label={n('subjects.tools', { subject: n(`subjects.${subject.id}`) })}
      className="relative flex items-center gap-0.5 p-1"
    >
      <LayerPicker layers={layers} />
      {layers.length > 0 && tools.length > 0 && (
        <span aria-hidden className="mx-1 h-6 w-px bg-line-strong" />
      )}
      {tools.map(({ icon, label, ...tool }) => (
        <DockIcon key={label} icon={icon} label={n(label)}>
          <ToolLink tool={{ icon, label, ...tool }} bodyId={bodyId} />
        </DockIcon>
      ))}
    </Panel>
  );
}
