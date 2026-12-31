import { EyeOffIcon, UsersRoundIcon } from 'lucide-react';
import type { Colleague } from '@dyingstar-admin/schemas';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useColleagues } from '~/hooks/useTeam';
import { useNebulaText } from '~/i18n';
import type { Body } from '~/lib/bodies';
import { colorOf, initials } from '~/lib/team';
import { useTeam } from '~/stores/team';

const FACES = 3;

export function Face({ person }: { person: Colleague }) {
  return (
    <span
      aria-hidden
      className="grid size-6 place-items-center rounded-full text-xs font-semibold text-background ring-2 ring-background"
      style={{ background: colorOf(person.user) }}
    >
      {initials(person)}
    </span>
  );
}

/** Who else is on Nebula: where they look, following one of them, or staying unseen. */
export function TeamFaces({ bodies }: { bodies: readonly Body[] }) {
  const { n } = useNebulaText();
  const people = useColleagues();
  const { discreet, setDiscreet, following, follow } = useTeam();
  const label = n('team.present', { count: people.length });
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        title={label}
        className="flex h-8 items-center rounded-md px-1.5 text-fg-2 outline-none hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {people.length === 0 ? (
          discreet ? (
            <EyeOffIcon size={16} />
          ) : (
            <UsersRoundIcon size={16} />
          )
        ) : (
          <span className="flex -space-x-1.5">
            {people.slice(0, FACES).map((p) => (
              <Face key={p.user} person={p} />
            ))}
            {people.length > FACES && (
              <span className="pl-2.5 text-xs">+{people.length - FACES}</span>
            )}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-3 text-sm">
        <p className="font-medium">{label}</p>
        {people.length > 0 && (
          <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
            {people.map((p) => (
              <li key={p.user} className="flex items-center gap-2">
                <Face person={p} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.name ?? p.user}</span>
                  <span className="block truncate text-xs text-fg-3">
                    {bodies.find((b) => b.id === p.look?.bodyId)?.name ?? n('bar.system')}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant={following === p.user ? 'secondary' : 'ghost'}
                  aria-pressed={following === p.user}
                  onClick={() => follow(following === p.user ? null : p.user)}
                >
                  {n(following === p.user ? 'team.stop' : 'team.follow')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <label className="flex items-start gap-2 border-t pt-3">
          <input
            type="checkbox"
            className="mt-1 accent-link"
            checked={discreet}
            onChange={(event) => setDiscreet(event.target.checked)}
          />
          <span>
            {n('team.discreet')}
            <span className="block text-xs text-fg-3">{n('team.discreetHint')}</span>
          </span>
        </label>
      </PopoverContent>
    </Popover>
  );
}
