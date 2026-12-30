import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@/components/molecules/Pagination';
import { WalletActions } from '@/components/organisms/WalletActions';
import { Button } from '@/components/ui/button';
import { useLedger, useWallet, type WalletHolder } from '@/hooks/useEconomie';
import { cn } from '@/lib/cn';
import { formatAmount, ledgerNote, signedAmount } from '@/lib/economy';
import { MODERATION_PAGE_SIZE } from '@/lib/moderationSearch';
import { useNebulaText } from '~/i18n';
import { ago } from '~/lib/words';

/** Movements shown before one asks for the rest. */
const LAST = 5;

interface PurseProps {
  holder: WalletHolder;
  id: string;
  name: string;
  /** A country or a federation: it may issue money. */
  mintable?: boolean;
}

/** What someone or something has in the bank, and what came in and went out last. */
export function Purse({ holder, id, name, mintable = false }: PurseProps) {
  const { t } = useTranslation();
  const { n, locale } = useNebulaText();
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(1);
  const wallet = useWallet(holder, id);
  const ledger = useLedger(holder, id, page);
  if (wallet.isError) return <p className="text-sm text-fg-2">{n('desk.unavailable')}</p>;
  if (!wallet.data) return null;
  const { accounts = [] } = wallet.data;
  const own = new Set(accounts.map((a) => a.id));
  const moves = ledger.data?.items ?? [];
  const total = ledger.data?.total ?? 0;
  return (
    <section aria-label={n('money.purse')} className="flex flex-col gap-3">
      {accounts.length === 0 && <p className="text-sm text-fg-2">{n('money.noAccount')}</p>}
      {accounts.map((a) => (
        <p key={a.id} className="text-xl font-semibold tabular-nums">
          {formatAmount(a.balance, a.currency, locale)}
          {a.status !== 'active' && (
            <span className="text-sm font-normal text-amber-400">
              {' '}
              {t(`economy.status.${a.status}`)}
            </span>
          )}
        </p>
      ))}
      <WalletActions
        holder={holder}
        id={id}
        name={name}
        balance={accounts.find((a) => a.currency === 'credits')?.balance ?? 0}
        mintable={mintable}
      />
      <ul className="flex flex-col gap-2">
        {(all ? moves : moves.slice(0, LAST)).map((move) => {
          const amount = signedAmount(move, own);
          return (
            <li key={String(move.id)} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate">
                  {t(`economy.types.${move.type}` as never, { defaultValue: move.type })}
                </span>
                <span className="block truncate text-xs text-fg-3">
                  {[ago(move.createdAt, locale), ledgerNote(move)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className={cn('shrink-0 tabular-nums', amount > 0 && 'text-success')}>
                {amount > 0 ? '+' : ''}
                {formatAmount(amount, move.currency, locale)}
              </span>
            </li>
          );
        })}
      </ul>
      {!all && total > LAST && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setAll(true)}>
          {n('money.all', { count: total })}
        </Button>
      )}
      {all && total > MODERATION_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={MODERATION_PAGE_SIZE}
          total={total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
