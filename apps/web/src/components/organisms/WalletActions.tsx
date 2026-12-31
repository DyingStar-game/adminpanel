import { useState } from 'react';
import { movementPermission } from '@dyingstar-admin/schemas';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/useCan';
import { usePoliticalSettings, type WalletHolder } from '@/hooks/useEconomie';
import { MintMoneyDialog } from './MintMoneyDialog';
import { MoneyMovementDialog } from './MoneyMovementDialog';

interface WalletActionsProps {
  holder: WalletHolder;
  id: string;
  /** The holder's name, for the movements' summaries. */
  name: string;
  /** Its balance in credits now (0 without an account). */
  balance: number;
  /** A country or a federation: money may be issued into its treasury (`economie`'s README). */
  mintable?: boolean;
}

/** Credit, debit and issue money, for the capability roles of `economie`'s README (step O.3). */
export function WalletActions({ holder, id, name, balance, mintable = false }: WalletActionsProps) {
  const { t } = useTranslation();
  const can = useCan();
  const [dialog, setDialog] = useState<'credit' | 'debit' | 'mint' | null>(null);
  const issues = holder === 'politics' && mintable && can('economie.moneyIssue');
  const settings = usePoliticalSettings(id, issues);
  const actions = [
    ...(can(movementPermission(holder, 'credit')) ? (['credit'] as const) : []),
    ...(can(movementPermission(holder, 'debit')) ? (['debit'] as const) : []),
    ...(issues && settings.data ? (['mint'] as const) : []),
  ];
  if (actions.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <Button key={action} variant="outline" size="sm" onClick={() => setDialog(action)}>
          {t(`economy.actions.${action}`)}
        </Button>
      ))}
      {(dialog === 'credit' || dialog === 'debit') && (
        <MoneyMovementDialog
          holder={holder}
          target={{ id, name }}
          direction={dialog}
          balance={balance}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'mint' && settings.data && (
        <MintMoneyDialog
          entity={{ id, name }}
          settings={settings.data}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
