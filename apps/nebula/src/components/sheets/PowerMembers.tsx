import type { usePoliticalEntity } from '@/hooks/useOrganisations';
import { politicalMembers } from '@/lib/organisations';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';

type Entity = NonNullable<ReturnType<typeof usePoliticalEntity>['data']>;

/** Members shown at once; its page has the rest. */
const SHOWN = 6;

/** Who runs a power, and by which office. */
export function PowerMembers({ entity }: { entity: Entity }) {
  const { n } = useNebulaText();
  const goTo = useView((s) => s.goTo);
  const members = politicalMembers(entity.members).slice(0, SHOWN);
  if (members.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium">{n('power.members', { count: entity.memberCount })}</h3>
      <ul className="flex flex-col gap-1">
        {members.map((m) => (
          <li key={m.playerId} className="flex justify-between gap-2 text-sm">
            <button
              type="button"
              className="truncate text-link hover:underline"
              onClick={() => goTo({ kind: 'player', id: m.playerId })}
            >
              {m.displayName}
            </button>
            <span className="shrink-0 text-xs text-fg-3">{m.role}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
