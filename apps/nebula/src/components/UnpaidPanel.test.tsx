import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { UnpaidPanel } from './UnpaidPanel';

it('says what an unpaid tax is', async () => {
  useInProcessBff();
  renderNebula(<UnpaidPanel world={world()} />, { permissions: ['economie.politicsRead'] });
  expect(await screen.findByRole('region', { name: 'Unpaid taxes' })).toHaveTextContent(/by force/);
});
