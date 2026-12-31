import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { AuthorizationsPanel } from './AuthorizationsPanel';

it('says who is spared, and a lead withdraws it in two clicks', async () => {
  const { law } = useInProcessBff();
  renderNebula(<AuthorizationsPanel />, { permissions: ['law.write', 'law.enforce'] });
  expect(await screen.findByText('depot-parking')).toBeInTheDocument();
  const revoke = () => screen.getByRole('button', { name: 'Withdraw' });
  await userEvent.click(revoke());
  expect(law.writes).toHaveLength(0);
  await userEvent.click(revoke());
  await expect
    .poll(() => law.writes.map((w) => w.call))
    .toEqual([`POST /authorizations/${lawIds.authorization}/revoke`]);
});

it('only reads for the others', async () => {
  useInProcessBff();
  renderNebula(<AuthorizationsPanel />, { permissions: ['law.write'] });
  expect(await screen.findByText('Night deliveries')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Withdraw' })).not.toBeInTheDocument();
});
