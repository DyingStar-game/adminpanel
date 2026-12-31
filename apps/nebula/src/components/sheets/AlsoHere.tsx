import { useColleagues } from '~/hooks/useTeam';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { Face } from '../TeamFaces';

/** Who else has the same thing open: a courtesy, nothing is locked. */
export function AlsoHere() {
  const { n } = useNebulaText();
  const selection = useView((s) => s.selection);
  const here = useColleagues().filter(
    ({ look }) =>
      !!selection && look?.selection?.id === selection.id && look.selection.kind === selection.kind,
  );
  if (here.length === 0) return null;
  return (
    <p className="flex items-center gap-2 text-xs text-fg-2">
      <span className="flex -space-x-1.5">
        {here.map((p) => (
          <Face key={p.user} person={p} />
        ))}
      </span>
      {n('team.also', { count: here.length, name: here[0]?.name ?? here[0]?.user ?? '' })}
    </p>
  );
}
