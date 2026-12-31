import { usePlayerNames } from '@/hooks/useModeration';
import { cn } from '@/lib/cn';
import { useNebulaText } from '~/i18n';
import { crateStory } from '~/lib/crate';
import { ago } from '~/lib/words';
import { useView } from '~/stores/view';

const BAD = ['stolen', 'abandoned'];

/** Whose a crate is, and what became of it: stolen, abandoned, found, on its way for a mission. */
export function CrateFate({ data, kept }: { data: unknown; kept: boolean }) {
  const { n, locale } = useNebulaText();
  const { owner, mission, events } = crateStory(data, kept);
  const names = usePlayerNames(events.flatMap((e) => [e.by, e.victim]));
  const goTo = useView((s) => s.goTo);
  const player = (id: string) => (
    <button
      type="button"
      className="text-link hover:underline"
      onClick={() => goTo({ kind: 'player', id })}
    >
      {names.get(id) ?? n('kinds.player')}
    </button>
  );
  if (!owner && !mission && !events.length) return null;
  return (
    <ul className="flex flex-col gap-1.5 text-sm text-fg-2">
      {events.map(({ what, by, victim, at }) => (
        <li key={what} className="flex flex-wrap gap-x-1.5">
          <span className={cn('font-medium', BAD.includes(what) && 'text-amber-400')}>
            {n(`crate.${what}`)}
          </span>
          {by && (
            <span>
              {n('crate.by')} {player(by)}
            </span>
          )}
          {what === 'stolen' && (
            <span>
              {n('crate.from')} {victim ? player(victim) : n('crate.warehouse')}
            </span>
          )}
          {at && <span className="text-fg-3">{ago(new Date(at).toISOString(), locale)}</span>}
        </li>
      ))}
      {owner && <li>{n('crate.owner', { owner })}</li>}
      {mission && <li>{n('crate.mission', { mission })}</li>}
    </ul>
  );
}
