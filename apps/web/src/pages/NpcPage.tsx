import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from 'lucide-react';
import { MonoText } from '@/components/atoms/MonoText';
import { NpcLiveBadge } from '@/components/molecules/NpcLiveBadge';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { StudioLink } from '@/components/molecules/StudioLink';
import { NpcEventsFeed } from '@/components/organisms/NpcEventsFeed';
import { NpcIdentityForm } from '@/components/organisms/NpcIdentityForm';
import { NpcModeration } from '@/components/organisms/NpcModeration';
import { NpcOverview } from '@/components/organisms/NpcOverview';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePanel } from '@/hooks/usePanel';
import { useGatewayTokens, useNpc } from '@/hooks/useNpcs';
import { ApiError } from '@/lib/api';
import { isClusterNpc, liveState, npcErrorKey, studioLink } from '@/lib/npcs';
import { NPC_TABS, type NpcSearch } from '@/lib/npcSearch';

interface NpcPageProps {
  npcId: string;
  search: NpcSearch;
  onSearchChange: (next: NpcSearch) => void;
  onBack: () => void;
  /** After its deletion: back to the roster. */
  onDeleted: () => void;
}

/**
 * An NPC (ADR 0031, 0033), as the gateway knows it: its overview, moderation, events and
 * identity, each a tab of the URL; polled every 3 s while on screen (ADR 0009). How it lives
 * (role, routine, tasks, logs) is in its client's studio: the cluster client's NPCs link to
 * their page there; another client's are only moderated here.
 */
export function NpcPage({ npcId, search, onSearchChange, onBack, onDeleted }: NpcPageProps) {
  const { t } = useTranslation();
  const npc = useNpc(npcId);
  const tokens = useGatewayTokens();
  const { data: panel } = usePanel();
  const [kind, setKind] = useState<string | undefined>(undefined);
  const detail = npc.data;
  const back = (
    <Button variant="ghost" size="icon-sm" aria-label={t('npcs.detail.back')} onClick={onBack}>
      <ArrowLeftIcon />
    </Button>
  );

  if (!detail) {
    return (
      <ServicePageLayout title={t('npcs.detail.title')} leading={back}>
        {npc.isError ? (
          <ServiceNotice
            message={
              npc.error instanceof ApiError && npc.error.status === 404
                ? t('npcs.detail.notFound')
                : t(npcErrorKey(npc.error))
            }
          />
        ) : (
          <p className="text-sm text-fg-3">{t('npcs.loading')}</p>
        )}
      </ServicePageLayout>
    );
  }
  const live = liveState(detail.npc.live);
  const token = tokens.data?.items.find((tk) => tk.id === detail.npc.tokenId);
  const ours = isClusterNpc(detail.npc, tokens.data?.items);
  const studio = ours ? studioLink(panel?.npcStudioUrl, npcId) : null;
  const client = token ? (token.provisioned ? t('npcs.roster.clusterClient') : token.label) : null;

  return (
    <ServicePageLayout
      title={detail.npc.displayName}
      leading={back}
      meta={
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <MonoText tone="muted">{detail.npc.login}</MonoText>
          {client && <Badge variant={ours ? 'secondary' : 'outline'}>{client}</Badge>}
          <NpcLiveBadge state={live} label={t(`npcs.live.${live}`)} />
        </span>
      }
      actions={
        studio && (
          <StudioLink
            href={studio}
            size="sm"
            label={t('npcs.studio.manage')}
            newTab={t('npcs.studio.newTab')}
          />
        )
      }
    >
      <Tabs
        value={search.tab}
        onValueChange={(tab) => onSearchChange({ tab: tab as NpcSearch['tab'] })}
      >
        <TabsList>
          {NPC_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {t(`npcs.detail.tabs.${tab}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <NpcOverview detail={detail} client={client} studioHref={studio} onDeleted={onDeleted} />
        </TabsContent>
        <TabsContent value="moderation" className="pt-4">
          <NpcModeration npc={detail.npc} />
        </TabsContent>
        <TabsContent value="events" className="pt-4">
          <NpcEventsFeed npcId={npcId} kind={kind} onKindChange={setKind} />
        </TabsContent>
        <TabsContent value="identity" className="pt-4">
          {/* Started from the NPC as read; a save resets it to the values saved. */}
          <NpcIdentityForm key={npcId} npc={detail.npc} />
        </TabsContent>
      </Tabs>
    </ServicePageLayout>
  );
}
