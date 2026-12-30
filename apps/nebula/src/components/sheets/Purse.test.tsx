import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids, socialIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { Purse } from './Purse';

it('says what someone has and what moved last, signed from their side', async () => {
  useInProcessBff();
  renderNebula(<Purse holder="players" id={socialIds.griefer} name="griefer42" />, {
    permissions: ['economie.walletRead'],
  });
  expect(await screen.findByText('40 credits')).toBeInTheDocument();
  // They sent 150, and bore the tax of 10.
  expect(await screen.findByText('-160 credits')).toBeInTheDocument();
  expect(screen.getByText('+200 credits')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('lets who may credit do so, through the summary', async () => {
  const { economie } = useInProcessBff();
  renderNebula(<Purse holder="players" id={socialIds.griefer} name="griefer42" />, {
    permissions: ['economie.walletRead', 'economie.walletCredit'],
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Credit' }));
  expect(screen.getByRole('dialog', { name: 'Credit griefer42' })).toBeInTheDocument();
  expect(economie.writes).toEqual([]);
});

it('says when there is no account', async () => {
  useInProcessBff();
  renderNebula(<Purse holder="corporations" id={ids.logistics} name="DCM Logistics" />, {
    permissions: ['economie.walletRead'],
  });
  expect(await screen.findByText(/^No account/)).toBeInTheDocument();
});
