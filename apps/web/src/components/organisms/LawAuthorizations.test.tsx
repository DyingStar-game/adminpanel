import { expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { LawAuthorizations } from './LawAuthorizations';

it('lists the authorizations and withdraws one', async () => {
  const bff = useInProcessBff();
  renderWithProviders(<LawAuthorizations page={1} onPageChange={vi.fn()} />);
  expect(await screen.findByText('depot-parking')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Withdraw' }),
  );
  expect(await screen.findByText('Withdrawn')).toBeInTheDocument();
  expect(bff.law.writes).toEqual([{ call: `POST /authorizations/${lawIds.authorization}/revoke` }]);
});

it('lets a narrator read them only', async () => {
  useInProcessBff();
  renderWithProviders(
    <PermissionsContext.Provider value={['law.write']}>
      <LawAuthorizations page={1} onPageChange={vi.fn()} />
    </PermissionsContext.Provider>,
  );
  expect(await screen.findByText('depot-parking')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Withdraw' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Give an authorization' })).toBeNull();
});
