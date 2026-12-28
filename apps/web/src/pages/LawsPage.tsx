import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { OptionSelect } from '@/components/molecules/OptionSelect';
import { Pagination } from '@/components/molecules/Pagination';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { LawOffences } from '@/components/organisms/LawOffences';
import { LawAuthorizations } from '@/components/organisms/LawAuthorizations';
import { LawZones } from '@/components/organisms/LawZones';
import { LawsTable } from '@/components/organisms/LawsTable';
import { ServicePageLayout } from '@/components/templates/ServicePageLayout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLawExport } from '@/hooks/useLawExport';
import { useLawFindings, useLaws, useStandingLaws } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { lawErrorKey } from '@/lib/lawErrors';
import { LAW_TABS, LAWS_PAGE_SIZE, OFFENCE_STATUSES, type LawsSearch } from '@/lib/laws';

const ALL = 'all';

interface LawsPageProps {
  search: LawsSearch;
  onSearchChange: (next: LawsSearch) => void;
  onNewLaw: () => void;
  onImport: () => void;
  onOpenLaw: (id: string) => void;
  onOpenPlayer: (id: string) => void;
}

/** `law` (ADR 0034): the laws of the powers, the offences, the authorizations, each a tab of the URL. */
export function LawsPage({
  search,
  onSearchChange,
  onNewLaw,
  onImport,
  onOpenLaw,
  onOpenPlayer,
}: LawsPageProps) {
  const { t } = useTranslation();
  const text = useLawText();
  const laws = useLaws(search.authority, search.tab === 'laws' ? search.page : 1);
  const findings = useLawFindings().data?.items;
  const exportLaws = useLawExport();
  const standing = useStandingLaws();
  const exportAll = async () => {
    try {
      const all = await standing.mutateAsync(search.authority);
      if (all.length === 0) toast.info(t('laws.none'));
      else exportLaws?.(all);
    } catch (error) {
      toast.error(t(lawErrorKey(error)));
    }
  };
  /** Any other filter starts over at the first page. */
  const set = (next: Partial<LawsSearch>) => onSearchChange({ ...search, page: 1, ...next });

  return (
    <ServicePageLayout
      title={t('laws.title')}
      meta={<p className="text-sm text-fg-3">{t('laws.lead')}</p>}
      actions={
        <>
          {search.tab === 'laws' && (
            <Button
              variant="outline"
              size="sm"
              disabled={!exportLaws || standing.isPending}
              onClick={() => void exportAll()}
            >
              {t('laws.file.exportAll')}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onImport}>
            {t('laws.file.import')}
          </Button>
          <Button size="sm" onClick={onNewLaw}>
            {t('laws.new')}
          </Button>
        </>
      }
    >
      <Tabs value={search.tab} onValueChange={(tab) => set({ tab: tab as LawsSearch['tab'] })}>
        <div className="flex flex-wrap items-center gap-2">
          <TabsList>
            {LAW_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {t(`laws.tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <OptionSelect<string>
            label={t('laws.columns.authority')}
            value={search.authority ?? ALL}
            options={[
              { value: ALL, label: t('laws.allAuthorities') },
              ...text.authorities.map((a) => ({ value: a.id, label: a.name })),
            ]}
            onChange={(id) => set({ authority: id === ALL ? undefined : id })}
          />
          {search.tab === 'offences' && (
            <OptionSelect<string>
              label={t('laws.offences.status')}
              value={search.status ?? ALL}
              options={[
                { value: ALL, label: t('laws.offences.allStatuses') },
                ...OFFENCE_STATUSES.map((s) => ({
                  value: s,
                  label: t(`laws.offences.statuses.${s}`),
                })),
              ]}
              onChange={(s) => set({ status: OFFENCE_STATUSES.find((known) => known === s) })}
            />
          )}
          {search.tab === 'offences' && search.player && (
            <Button variant="outline" size="xs" onClick={() => set({ player: undefined })}>
              {t('laws.offences.everyPlayer')}
            </Button>
          )}
        </div>
        <TabsContent value="laws" className="flex flex-col gap-3 pt-4">
          {laws.isError ? (
            <ServiceNotice message={t(lawErrorKey(laws.error))} />
          ) : (
            <>
              <LawsTable laws={laws.data?.items ?? []} findings={findings} onOpen={onOpenLaw} />
              <Pagination
                page={search.page}
                pageSize={LAWS_PAGE_SIZE}
                total={laws.data?.total ?? 0}
                onPageChange={(page) => set({ page })}
              />
            </>
          )}
        </TabsContent>
        <TabsContent value="offences" className="pt-4">
          <LawOffences
            filter={{
              authorityId: search.authority,
              playerId: search.player,
              status: search.status,
            }}
            page={search.page}
            onPageChange={(page) => set({ page })}
            onOpenPlayer={onOpenPlayer}
            onOpenLaw={onOpenLaw}
          />
        </TabsContent>
        <TabsContent value="authorizations" className="pt-4">
          <LawAuthorizations
            authorityId={search.authority}
            page={search.page}
            onPageChange={(page) => set({ page })}
          />
        </TabsContent>
        <TabsContent value="zones" className="flex flex-col gap-3 pt-4">
          <p className="text-sm text-fg-3">{t('laws.zones.lead')}</p>
          <LawZones authorityId={search.authority} />
        </TabsContent>
      </Tabs>
    </ServicePageLayout>
  );
}
