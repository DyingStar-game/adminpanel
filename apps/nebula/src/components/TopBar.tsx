import { ChevronRightIcon, ScrollTextIcon, StickyNoteIcon } from 'lucide-react';
import { UserMenu } from '@/components/molecules/UserMenu';
import { Button } from '@/components/ui/button';
import { signOut, useSession } from '@/hooks/useSession';
import { usePreferences } from '@/stores/preferences';
import { useTranslation } from 'react-i18next';
import type { World } from '~/hooks/useWorld';
import { useNebulaText } from '~/i18n';
import type { Attention } from '~/lib/attention';
import type { Body } from '~/lib/bodies';
import { useView } from '~/stores/view';
import { AttentionMenu } from './AttentionMenu';
import { Diagnostics } from './Diagnostics';
import { NebulaMark } from './NebulaMark';
import { TeamFaces } from './TeamFaces';
import { UniversalSearch } from './UniversalSearch';

interface TopBarProps {
  body: Body | undefined;
  bodies: Body[];
  world: World;
  attention: Attention[];
  total: number;
  /** The body things wait on. */
  home: string | undefined;
}

/** Where one is, what one looks for, what waits, who one is. */
export function TopBar({ body, bodies, world, attention, total, home }: TopBarProps) {
  const { t } = useTranslation();
  const { n } = useNebulaText();
  const { me } = useSession();
  const { locale, setLocale } = usePreferences();
  const { leaveBody, desk, openDesk } = useView();
  const star = bodies.find((b) => b.star);
  return (
    <header className="absolute inset-x-0 top-0 z-40 grid grid-cols-[1fr_minmax(16rem,26rem)_1fr] items-center gap-4 bg-linear-to-b from-background/95 to-transparent px-5 py-3">
      <nav className="flex min-w-0 items-center gap-2 text-sm">
        <button
          type="button"
          onClick={leaveBody}
          title={n('bar.home')}
          className="flex items-center gap-2 rounded-md pr-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <NebulaMark />
          Nebula
        </button>
        <button type="button" onClick={leaveBody} className="text-fg-2 hover:text-foreground">
          {star?.name ?? n('bar.system')}
        </button>
        {body && (
          <>
            <ChevronRightIcon size={14} className="text-fg-3" aria-hidden />
            <span aria-current="location" className="truncate font-medium">
              {body.name}
            </span>
          </>
        )}
      </nav>
      <UniversalSearch bodies={bodies} world={world} />
      <div className="flex items-center justify-end gap-2">
        <TeamFaces bodies={bodies} />
        {body && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={n('notes.title')}
            title={n('notes.title')}
            aria-pressed={desk === 'notes'}
            onClick={() => openDesk(desk === 'notes' ? null : 'notes')}
          >
            <StickyNoteIcon />
          </Button>
        )}
        <Diagnostics body={body} roads={!!world.ways} />
        <AttentionMenu attention={attention} total={total} home={home} />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={n('journal.title')}
          title={n('journal.title')}
          aria-pressed={desk === 'journal'}
          onClick={() => openDesk(desk === 'journal' ? null : 'journal')}
        >
          <ScrollTextIcon />
        </Button>
        <Button variant="ghost" size="sm" asChild>
          {/* The panel is another app of the same server: a full page. */}
          <a href="/">{n('bar.panel')}</a>
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}>
          {n('bar.language')}
        </Button>
        {me?.user && (
          <UserMenu
            username={me.user.username}
            name={me.user.name}
            roles={me.roles}
            onSignOut={() => void signOut()}
            labels={{
              account: t('session.account'),
              signedInAs: t('session.signedInAs'),
              roles: t('session.roles'),
              noRoles: t('session.noRoles'),
              signOut: t('session.signOut'),
            }}
          />
        )}
      </div>
    </header>
  );
}
