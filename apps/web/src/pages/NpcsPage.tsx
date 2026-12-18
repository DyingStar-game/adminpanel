import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StudioLink } from '@/components/molecules/StudioLink';
import { NpcDeleteDialog } from '@/components/organisms/NpcDeleteDialog';
import { NpcEventsFeed } from '@/components/organisms/NpcEventsFeed';
import { NpcRoster, type SelectedNpc } from '@/components/organisms/NpcRoster';
import { NpcSwitchPanel } from '@/components/organisms/NpcSwitchPanel';
import { NpcTokens } from '@/components/organisms/NpcTokens';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCan } from '@/hooks/useCan';
import { usePanel } from '@/hooks/usePanel';
import { studioLink } from '@/lib/npcs';
import { NPCS_TABS, type NpcsSearch } from '@/lib/npcSearch';

interface NpcsPageProps {
  search: NpcsSearch;
  onSearchChange: (next: NpcsSearch) => void;
  onOpenNpc: (id: string) => void;
}

/**
 * The NPCs (ADR 0031, 0033), as the NPC gateway knows them: its switch and counts, the roster
 * (the selected ones deleted for good), the events and the gateway tokens, each a tab of the URL.
 * How the cluster client's NPCs live — adding them, their routines, villages, tasks — is managed
 * in its studio, linked from here. Only the tab on screen is mounted, so only its data is polled
 * (ADR 0009).
 */
export function NpcsPage({ search, onSearchChange, onOpenNpc }: NpcsPageProps) {
  const { t } = useTranslation();
  const can = useCan();
  const { data: panel } = usePanel();
  const studio = studioLink(panel?.npcStudioUrl);
  const [selected, setSelected] = useState<SelectedNpc[]>([]);
  const [deleting, setDeleting] = useState(false);
  const set = (next: Partial<NpcsSearch>) => onSearchChange({ ...search, ...next });

  return (
    <ServicePageLayout
      title={t('npcs.title')}
      meta={<p className="text-sm text-fg-3">{t('npcs.lead')}</p>}
      actions={
        <>
          {studio && (
            <StudioLink
              href={studio}
              size="sm"
              label={t('npcs.studio.openStudio')}
              newTab={t('npcs.studio.newTab')}
            />
          )}
          {can('npc.manage') && (
            <Button
              size="sm"
              variant="destructive"
              disabled={!selected.length}
              onClick={() => setDeleting(true)}
            >
              {t('npcs.remove.openSelected', { count: selected.length })}
            </Button>
          )}
        </>
      }
    >
      <NpcSwitchPanel />
      <Tabs value={search.tab} onValueChange={(tab) => set({ tab: tab as NpcsSearch['tab'] })}>
        <TabsList>
          {NPCS_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {t(`npcs.tabs.${tab}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="roster" className="pt-4">
          <NpcRoster
            filters={{ q: search.q, token: search.token, online: search.online }}
            page={search.page}
            onFiltersChange={(filters) => set({ ...filters, page: 1 })}
            onPageChange={(page) => set({ page })}
            selected={selected}
            onSelectedChange={setSelected}
            onOpenNpc={onOpenNpc}
          />
        </TabsContent>
        <TabsContent value="activity" className="pt-4">
          <NpcEventsFeed
            npcId={null}
            kind={search.kind}
            onKindChange={(kind) => set({ kind })}
            onOpenNpc={onOpenNpc}
          />
        </TabsContent>
        <TabsContent value="tokens" className="pt-4">
          <NpcTokens onOpenToken={(token) => onSearchChange({ tab: 'roster', token, page: 1 })} />
        </TabsContent>
      </Tabs>
      {deleting && (
        <NpcDeleteDialog
          selected={selected}
          onClose={() => setDeleting(false)}
          onDone={() => setSelected([])}
        />
      )}
    </ServicePageLayout>
  );
}
