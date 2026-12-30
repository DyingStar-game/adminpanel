import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { socialIds } from '@dyingstar-admin/testing';
import { PermissionsContext } from '@/hooks/useCan';
import { useInProcessBff } from '@/test/bff';
import { renderWithProviders } from '@/test/render';
import { WalletActions } from './WalletActions';

it('offers nothing to who may only read', () => {
  useInProcessBff();
  renderWithProviders(
    <PermissionsContext.Provider value={['economie.walletRead']}>
      <WalletActions holder="players" id={socialIds.reporter} name="ddurieux" balance={10} />
    </PermissionsContext.Provider>,
  );
  expect(screen.queryByRole('button')).toBeNull();
});
