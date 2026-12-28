import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Authorization } from '@dyingstar-admin/contracts/law';
import { DataTable } from '@/components/molecules/DataTable';
import { Pagination } from '@/components/molecules/Pagination';
import { ServiceNotice } from '@/components/molecules/ServiceNotice';
import { WriteConfirm } from '@/components/molecules/WriteConfirm';
import { HolderLink } from '@/components/organisms/HolderLink';
import { AuthorizationDialog } from '@/components/organisms/AuthorizationDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useAuthorizations, useRevokeAuthorization } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { usePlayerNames } from '@/hooks/useModeration';
import { usePanel } from '@/hooks/usePanel';
import { ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { lawErrorKey } from '@/lib/lawErrors';
import { LAWS_PAGE_SIZE } from '@/lib/laws';

interface LawAuthorizationsProps {
  authorityId?: string | undefined;
  page: number;
  onPageChange: (page: number) => void;
}

/** Authorizations given by the powers, the newest first; a lead gives and withdraws them. */
export function LawAuthorizations({ authorityId, page, onPageChange }: LawAuthorizationsProps) {
  const { t, i18n } = useTranslation();
  const text = useLawText();
  const can = useCan();
  const { services } = usePanel();
  const lead = can('law.enforce');
  const social = services.includes('social') && can('social.moderate');
  const authorizations = useAuthorizations(authorityId, page);
  const rows = authorizations.data?.items ?? [];
  const names = usePlayerNames(
    social
      ? rows.flatMap((p) => (p.holderType === 'player' && p.holderId ? [p.holderId] : []))
      : [],
  );
  const revoke = useRevokeAuthorization();
  const [giving, setGiving] = useState(false);
  const [asked, setAsked] = useState<Authorization | null>(null);

  if (authorizations.isError)
    return <ServiceNotice message={t(lawErrorKey(authorizations.error))} />;

  const over = (p: Authorization) => p.endsAt !== null && Date.parse(p.endsAt) <= Date.now();
  const confirm = async (authorization: Authorization) => {
    setAsked(null);
    try {
      await revoke.mutateAsync(authorization.id);
      toast.success(t('laws.authorizations.revoked'));
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : t('laws.unavailable'));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {lead && (
        <Button size="sm" className="self-start" onClick={() => setGiving(true)}>
          {t('laws.authorizations.give')}
        </Button>
      )}
      <DataTable<Authorization>
        label={t('laws.tabs.authorizations')}
        rows={rows}
        rowKey={(p) => p.id}
        empty={t('laws.authorizations.none')}
        columns={[
          { key: 'code', header: t('laws.authorizations.code'), cell: (p) => p.code },
          {
            key: 'holder',
            header: t('laws.authorizations.holder'),
            cell: (p) => (
              <span className="inline-flex items-center gap-1">
                <span className="text-fg-3">{t(`laws.holder.${p.holderType}`)}</span>
                {p.holderType === 'power' && p.holderId && text.authorityName(p.holderId)}
                {(p.holderType === 'player' || p.holderType === 'corporation') && p.holderId && (
                  <HolderLink
                    type={p.holderType}
                    id={p.holderId}
                    players={Object.fromEntries(names)}
                  />
                )}
                {p.holderName}
              </span>
            ),
          },
          {
            key: 'authority',
            header: t('laws.columns.authority'),
            cell: (p) => text.authorityName(p.authorityId),
          },
          { key: 'note', header: t('laws.authorizations.note'), cell: (p) => p.note },
          {
            key: 'until',
            header: t('laws.authorizations.endsAt'),
            cell: (p) =>
              p.revokedBy
                ? t('laws.authorizations.withdrawn')
                : p.endsAt
                  ? formatDateTime(p.endsAt, i18n.language)
                  : t('laws.authorizations.forGood'),
            className: 'whitespace-nowrap',
          },
          ...(lead
            ? [
                {
                  key: 'actions',
                  header: '',
                  cell: (p: Authorization) =>
                    !over(p) && (
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={revoke.isPending}
                        onClick={() => setAsked(p)}
                      >
                        {t('laws.authorizations.revoke')}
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
        total={authorizations.data?.total ?? 0}
        onPageChange={onPageChange}
      />
      {giving && <AuthorizationDialog authorityId={authorityId} onClose={() => setGiving(false)} />}
      {asked && (
        <WriteConfirm
          open
          destructive
          title={t('laws.authorizations.revokeTitle')}
          description={<p>{t('laws.authorizations.revokeText', { code: asked.code })}</p>}
          confirmLabel={t('laws.authorizations.revoke')}
          cancelLabel={t('confirm.cancel')}
          onConfirm={() => void confirm(asked)}
          onCancel={() => setAsked(null)}
        />
      )}
    </div>
  );
}
