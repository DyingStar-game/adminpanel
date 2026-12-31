import { Outlet, createRootRoute, useNavigate, useRouterState } from '@tanstack/react-router';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { UuidSchema } from '@dyingstar-admin/schemas';
import { ItemActionsHost } from '@/components/organisms/ItemActionsHost';
import { TopBar } from '@/components/organisms/TopBar';
import { AppShell } from '@/components/templates/AppShell';
import { Sidebar } from '@/components/organisms/Sidebar';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { UserMenu } from '@/components/molecules/UserMenu';
import { useCan } from '@/hooks/useCan';
import { useGoToItem } from '@/hooks/useGoToItem';
import { itemOfPath, ROOTS, useItemNavigation } from '@/hooks/useItemNavigation';
import { signOut, useSession } from '@/hooks/useSession';
import { ExplorerSearchSchema } from '@/lib/explorerSearch';
import { SECTION_ACCESS, sectionOf } from '@/lib/sections';

function RootLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const goToItem = useGoToItem();
  const { openInExplorer, afterCreate, afterDelete } = useItemNavigation();
  const location = useRouterState({ select: (s) => s.location });
  const { me } = useSession();
  const can = useCan();

  // The API has no name search (ADR 0007): only full UUIDs can be opened.
  const search = async (query: string) => {
    if (!UuidSchema.safeParse(query).success)
      return void toast.error(t('search.uuidOnly', { query }));
    const item = await goToItem(query);
    if (!item) return void toast.error(t('explorer.notFound', { uuid: query }));
    openInExplorer(item);
  };

  const activeNav = sectionOf(location.pathname);
  const { permission, deniedKey } = SECTION_ACCESS[activeNav];
  // The home page only sends people to the section their account opens on.
  const allowed = location.pathname === '/' || can(permission);

  /** Level on screen: the item being viewed, or the listed explorer level. */
  const levelOnScreen = () => {
    const viewed = itemOfPath(location.pathname);
    if (viewed) return { parentId: viewed, objectType: undefined };
    const explorer = ExplorerSearchSchema.safeParse(location.search);
    const level = explorer.success && explorer.data.scope === 'level' ? explorer.data : null;
    return level ? { parentId: level.parent, objectType: level.type } : null;
  };

  /** The import gives the level on screen to items without a parent (ADR 0019). */
  const openImport = () => {
    const level = levelOnScreen();
    void navigate({ to: '/import', search: level ? { parent: level.parentId } : {} });
  };

  return (
    <TooltipProvider>
      <AppShell
        sidebar={
          <Sidebar
            active={activeNav}
            onNavigate={(id) =>
              id === 'import'
                ? openImport()
                : id === 'moderation'
                  ? void navigate({ to: '/moderation', search: { tab: 'overview' } })
                  : id === 'players'
                    ? void navigate({ to: '/players', search: { q: '', page: 1 } })
                    : id === 'organisations'
                      ? void navigate({
                          to: '/organisations',
                          search: { tab: 'corporations', q: '', page: 1 },
                        })
                      : id === 'economy'
                        ? void navigate({ to: '/economy', search: { days: 30 } })
                        : id === 'simulation'
                          ? void navigate({ to: '/simulation', search: { tab: 'overview' } })
                          : id === 'npcs'
                            ? void navigate({ to: '/npcs', search: { tab: 'roster', page: 1 } })
                            : id === 'missions'
                              ? void navigate({ to: '/missions', search: { page: 1 } })
                              : id === 'laws'
                                ? void navigate({ to: '/laws', search: { tab: 'laws', page: 1 } })
                                : id === 'placeNames'
                                  ? void navigate({
                                      to: '/exploration/names',
                                      search: { status: 'pending', page: 1 },
                                    })
                                  : void navigate({ to: '/explorer', search: ROOTS })
            }
            onHome={() => void navigate({ to: '/' })}
            version={APP_VERSION}
          />
        }
        topBar={
          <TopBar
            crumbs={[t('nav.admin'), t(`nav.items.${activeNav}`)]}
            onSearch={(query) => void search(query)}
            account={
              me?.user && (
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
              )
            }
          />
        }
      >
        {allowed ? <Outlet /> : <ServiceNotice message={t(deniedKey)} />}
      </AppShell>
      <ItemActionsHost onCreated={afterCreate} onDeleted={afterDelete} />
      {/* Dark only, like the first panel. */}
      <Toaster theme="dark" />
    </TooltipProvider>
  );
}

/** Version shown in the sidebar (the app package's). */
const APP_VERSION = '0.1.0';

export const Route = createRootRoute({ component: RootLayout });
