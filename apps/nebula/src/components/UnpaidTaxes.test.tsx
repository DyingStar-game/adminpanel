import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds, socialIds, type EconomieDataset } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula, world } from '~/test/render';
import { UnpaidTaxes } from './UnpaidTaxes';

const debt = (
  id: number,
  debtorType: 'player' | 'corporation',
  debtorId: string,
  amount: number,
): EconomieDataset['taxDebts'][number] => ({
  id,
  assessmentId: '9d000000-0000-4000-8000-00000000000' + String(id),
  entityId: organisationIds.commune,
  debtorType,
  debtorId,
  currency: 'credits',
  amount,
  taxType: 'income_tax',
  status: 'due',
  createdAt: '2026-10-08T10:00:00.000Z',
});
const permissions = ['social.moderate', 'economie.politicsRead'] as const;

it('adds up what each one owes, and leads to them', async () => {
  const { economie } = useInProcessBff();
  economie.data.taxDebts.push(
    debt(1, 'player', socialIds.griefer, 30),
    debt(2, 'player', socialIds.griefer, 40),
    debt(3, 'corporation', organisationIds.mining, 500),
  );
  renderNebula(<UnpaidTaxes world={world()} />, { permissions: [...permissions] });
  expect(await screen.findByText('570 credits owed by 2 taxpayers.')).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: /^griefer42.*2 taxes.*70/ }));
  expect(useView.getState().selection).toEqual({ kind: 'player', id: socialIds.griefer });
});

it('says so when nobody owes anything', async () => {
  useInProcessBff();
  renderNebula(<UnpaidTaxes world={world()} power={organisationIds.commune} />, {
    permissions: [...permissions],
  });
  expect(await screen.findByText('Nobody owes any tax.')).toBeInTheDocument();
});
