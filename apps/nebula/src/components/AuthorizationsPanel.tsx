import { useState } from 'react';
import type { Authorization } from '@dyingstar-admin/contracts/law';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@/components/molecules/Pagination';
import { AuthorizationDialog } from '@/components/organisms/AuthorizationDialog';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { useAuthorizations, useRevokeAuthorization } from '@/hooks/useLaws';
import { useLawText } from '@/hooks/useLawText';
import { usePlayerNames } from '@/hooks/useModeration';
import { formatDateTime } from '@/lib/format';
import { lawErrorKey } from '@/lib/lawErrors';
import { LAWS_PAGE_SIZE } from '@/lib/laws';
import { useAccess } from '~/hooks/useAccess';
import { useNebulaText } from '~/i18n';
import { useView } from '~/stores/view';
import { ConfirmButton } from './ConfirmButton';
import { ListPanel } from './ListPanel';

/** Withdrawn, or past its end. */
const over = (a: Authorization) =>
  !!a.revokedBy || (a.endsAt !== null && Date.parse(a.endsAt) <= Date.now());

/** Who the laws spare, and until when; a lead gives and withdraws it. */
export function AuthorizationsPanel() {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const text = useLawText();
  const lead = useCan()('law.enforce');
  const named = useAccess()({ service: 'social', permission: 'social.moderate' });
  const goTo = useView((s) => s.goTo);
  const [page, setPage] = useState(1);
  const [giving, setGiving] = useState(false);
  const { data, error } = useAuthorizations(undefined, page);
  const rows = data?.items ?? [];
  const names = usePlayerNames(
    named ? rows.flatMap((a) => (a.holderType === 'player' && a.holderId ? [a.holderId] : [])) : [],
  );
  const revoke = useRevokeAuthorization();
  const until = (a: Authorization) =>
    a.revokedBy
      ? t('laws.authorizations.withdrawn')
      : a.endsAt
        ? formatDateTime(a.endsAt, locale)
        : t('laws.authorizations.forGood');
  const nameOf = (a: Authorization) =>
    a.holderName ??
    (a.holderType === 'power' && a.holderId
      ? text.authorityName(a.holderId)
      : a.holderId && names.get(a.holderId));
  return (
    <ListPanel title={n('tools.authorizations')}>
      {lead && (
        <Button size="sm" className="self-start" onClick={() => setGiving(true)}>
          {t('laws.authorizations.give')}
        </Button>
      )}
      {error && <p className="text-sm text-fg-2">{t(lawErrorKey(error))}</p>}
      {data?.items.length === 0 && (
        <p className="text-sm text-fg-2">{t('laws.authorizations.none')}</p>
      )}
      <ul className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        {rows.map((a) => (
          <li key={a.id} className={`flex flex-col gap-1 text-sm ${over(a) ? 'opacity-60' : ''}`}>
            <p className="flex justify-between gap-2">
              <span className="truncate">{a.code}</span>
              <span className="shrink-0 text-xs text-fg-3">{until(a)}</span>
            </p>
            <p className="text-xs text-fg-2">
              {t(`laws.holder.${a.holderType}`)}{' '}
              {a.holderType === 'player' && a.holderId ? (
                <button
                  type="button"
                  className="text-link hover:underline"
                  onClick={() => a.holderId && goTo({ kind: 'player', id: a.holderId })}
                >
                  {nameOf(a) ?? n('law.see')}
                </button>
              ) : (
                nameOf(a)
              )}
              {` · ${text.authorityName(a.authorityId)}`}
            </p>
            {a.note && <p className="text-xs text-fg-3">{a.note}</p>}
            {lead && !over(a) && (
              <ConfirmButton
                label={t('laws.authorizations.revoke')}
                effect={t('laws.authorizations.revokeText', { code: a.code })}
                confirm={t('laws.authorizations.revoke')}
                cancel={n('desk.back')}
                pending={revoke.isPending}
                onConfirm={() => revoke.mutate(a.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {revoke.isError && (
        <p role="alert" className="text-sm text-destructive">
          {n('desk.failed')}
        </p>
      )}
      {data && data.total > LAWS_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={LAWS_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
      {giving && <AuthorizationDialog onClose={() => setGiving(false)} />}
    </ListPanel>
  );
}
