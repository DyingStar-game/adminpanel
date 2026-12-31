import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Offence } from '@dyingstar-admin/contracts/law';
import { DataTable } from '@/components/molecules/DataTable';
import { EntityLink } from '@/components/molecules/EntityLink';
import { Pagination } from '@/components/molecules/Pagination';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useOffences, usePardonOffence, type OffenceFilter } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { useOffenceText } from '@/hooks/useOffenceText';
import { usePlayerNames } from '@/hooks/useModeration';
import { usePanel } from '@/hooks/usePanel';
import { ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { lawErrorKey } from '@/lib/lawErrors';
import { LAWS_PAGE_SIZE } from '@/lib/laws';

interface LawOffencesProps {
  filter: OffenceFilter;
  page: number;
  onPageChange: (page: number) => void;
  onOpenPlayer: (playerId: string) => void;
  /** Opens the law broken; unset on that law's page. */
  onOpenLaw?: (lawId: string) => void;
}

/** Offences, the newest first: who, where, what was measured, what it cost; a lead may pardon. */
export function LawOffences({
  filter,
  page,
  onPageChange,
  onOpenPlayer,
  onOpenLaw,
}: LawOffencesProps) {
  const { t, i18n } = useTranslation();
  const text = useLawText();
  const { cost, measured, pardonable } = useOffenceText();
  const can = useCan();
  const { services } = usePanel();
  const social = services.includes('social') && can('social.moderate');
  const offences = useOffences(filter, page);
  const rows = offences.data?.items ?? [];
  const names = usePlayerNames(social ? rows.map((o) => o.playerId) : []);
  const pardon = usePardonOffence();
  const [asked, setAsked] = useState<Offence | null>(null);

  if (offences.isError) return <ServiceNotice message={t(lawErrorKey(offences.error))} />;

  const confirm = async (offence: Offence) => {
    setAsked(null);
    try {
      await pardon.mutateAsync(offence.id);
      toast.success(t('laws.offences.pardoned'));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <DataTable<Offence>
        label={t('laws.tabs.offences')}
        rows={rows}
        rowKey={(o) => o.id}
        empty={t('laws.offences.none')}
        columns={[
          {
            key: 'when',
            header: t('laws.offences.when'),
            cell: (o) => (
              <>
                {formatDateTime(o.occurredAt, i18n.language)}
                <div className="text-xs text-fg-2">{o.placeName}</div>
              </>
            ),
            className: 'whitespace-nowrap',
          },
          {
            key: 'player',
            header: t('laws.offences.player'),
            cell: (o) => (
              <EntityLink
                id={o.playerId}
                label={names.get(o.playerId)}
                onOpen={social ? onOpenPlayer : undefined}
              />
            ),
          },
          ...(onOpenLaw
            ? [
                {
                  key: 'law',
                  header: t('laws.offences.law'),
                  cell: (o: Offence) => (
                    <EntityLink id={o.lawId} label={text.local(o.lawTitle)} onOpen={onOpenLaw} />
                  ),
                  className: 'whitespace-nowrap',
                },
              ]
            : []),
          {
            key: 'measures',
            header: t('laws.offences.measures'),
            cell: (o) => <p className="min-w-44 text-xs text-fg-2">{measured(o)}</p>,
          },
          {
            key: 'repeat',
            header: t('laws.offences.repeat'),
            cell: (o) => o.repeat,
            className: 'text-right tabular-nums',
          },
          { key: 'cost', header: t('laws.offences.cost'), cell: cost },
          {
            key: 'status',
            header: t('laws.offences.status'),
            cell: (o) => <Badge variant="outline">{t(`laws.offences.statuses.${o.status}`)}</Badge>,
          },
          ...(can('law.enforce')
            ? [
                {
                  key: 'actions',
                  header: '',
                  cell: (o: Offence) =>
                    pardonable(o) && (
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={pardon.isPending}
                        onClick={() => setAsked(o)}
                      >
                        {t('laws.offences.pardon')}
                      </Button>
                    ),
                },
              ]
            : []),
        ]}
      />
      <Pagination
        page={page}
        pageSize={LAWS_PAGE_SIZE}
        total={offences.data?.total ?? 0}
        onPageChange={onPageChange}
      />
      {asked && (
        <WriteConfirm
          open
          title={t('laws.offences.pardonTitle')}
          description={<p>{t('laws.offences.pardonText', { cost: cost(asked) })}</p>}
          confirmLabel={t('laws.offences.pardon')}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => void confirm(asked)}
          onCancel={() => setAsked(null)}
        />
      )}
    </div>
  );
}
