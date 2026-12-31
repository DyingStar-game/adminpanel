import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Sanction } from '@dyingstar-admin/contracts/social';
import { Pagination } from '@/components/molecules/Pagination';
import { LiftSanctionDialog } from '@/components/organisms/LiftSanctionDialog';
import { Button } from '@/components/ui/button';
import { usePlayerNames, useSanctions } from '@/hooks/useModeration';
import { MODERATION_PAGE_SIZE } from '@/lib/moderationSearch';
import { useNebulaText } from '~/i18n';
import { momentText } from '~/lib/words';
import { DeskNote } from './DeskNote';

/** The sanctions in force: until when, why, and lifting one. */
export function SanctionList() {
  const { n, locale } = useNebulaText();
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [lifting, setLifting] = useState<Sanction | null>(null);
  const { data, isError } = useSanctions({ ended: false }, page);
  const names = usePlayerNames(data?.items.map((s) => s.playerId) ?? []);
  const nameOf = (id: string) => names.get(id) ?? id.slice(0, 8);
  return (
    <>
      <DeskNote failed={isError} empty={data?.total === 0} none={n('desk.noSanction')} />
      <ul className="-mr-2 min-h-0 overflow-y-auto pr-2 flex flex-col gap-2">
        {data?.items.map((sanction) => (
          <li key={sanction.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1">
              <Link
                to="/players/$playerId"
                params={{ playerId: sanction.playerId }}
                className="block truncate hover:underline"
              >
                {nameOf(sanction.playerId)}
              </Link>
              <span className="block truncate text-xs text-fg-2" title={sanction.reason}>
                {t(`moderation.sanctionType.${sanction.type}`)} ·{' '}
                {sanction.expiresAt
                  ? n('desk.until', { date: momentText(sanction.expiresAt, locale) })
                  : n('desk.forever')}
              </span>
              <span className="block truncate text-xs text-fg-3">{sanction.reason}</span>
            </span>
            <Button variant="outline" size="sm" onClick={() => setLifting(sanction)}>
              {t('moderation.actions.lift')}
            </Button>
          </li>
        ))}
      </ul>
      {data && data.total > MODERATION_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={MODERATION_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
      {lifting && (
        <LiftSanctionDialog
          sanction={lifting}
          playerName={nameOf(lifting.playerId)}
          onClose={() => setLifting(null)}
        />
      )}
    </>
  );
}
