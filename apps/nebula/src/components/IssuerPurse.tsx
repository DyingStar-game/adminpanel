import { useState } from 'react';
import type { Issuer } from '@dyingstar-admin/contracts/universesimulator';
import { formatAmount } from '@/lib/economy';
import { newUuid } from '@/lib/browser';
import { useFunding, useIssuerPurse } from '~/hooks/useWrittenMissions';
import { useNebulaText } from '~/i18n';
import { ConfirmButton } from './ConfirmButton';

/** What who offers the mission has; when it is too little, their power sends what lacks. */
export function IssuerPurse({ issuer, price }: { issuer: Issuer; price: number }) {
  const { n, locale } = useNebulaText();
  const { data: purse, isError } = useIssuerPurse(issuer.id);
  const fund = useFunding(issuer.id);
  // The same request sent twice moves the money once; the next one is another.
  const [requestId, setRequestId] = useState(newUuid);
  if (isError) return <p className="text-sm text-fg-3">{n('written.purseUnknown')}</p>;
  if (!purse) return null;
  const money = (amount: number) => formatAmount(amount, 'credits', locale);
  const lacking = price - purse.balance;
  const { funder } = purse;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className={lacking > 0 ? undefined : 'text-fg-3'}>
        {n(lacking > 0 ? 'written.short' : 'written.has', {
          name: issuer.name,
          balance: money(purse.balance),
          lacking: money(lacking),
        })}
      </p>
      {lacking > 0 && funder && funder.balance >= lacking && (
        <ConfirmButton
          label={n('written.fund', { funder: funder.name, amount: money(lacking) })}
          effect={n('written.fundEffect', {
            funder: funder.name,
            name: issuer.name,
            amount: money(lacking),
            left: money(funder.balance - lacking),
          })}
          confirm={n('written.fundConfirm')}
          cancel={n('desk.back')}
          pending={fund.isPending}
          onConfirm={() =>
            fund.mutate(
              { amount: lacking, requestId },
              { onSuccess: () => setRequestId(newUuid()) },
            )
          }
        />
      )}
      {lacking > 0 && funder && funder.balance < lacking && (
        <p>{n('written.funderShort', { funder: funder.name })}</p>
      )}
      {fund.isError && (
        <p role="alert" className="text-destructive">
          {n('written.fundFailed')}
        </p>
      )}
    </div>
  );
}
