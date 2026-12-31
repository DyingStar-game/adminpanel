import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula, world } from '~/test/render';
import { DoingsPanel } from './DoingsPanel';

it('shows them all, then one kind', async () => {
  useInProcessBff();
  renderNebula(<DoingsPanel world={world()} />, {
    permissions: ['simulation.view', 'social.moderate'],
  });
  await expect.poll(() => screen.queryAllByRole('listitem').length).toBe(3);
  await userEvent.click(screen.getByRole('combobox', { name: 'What' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Damage' }));
  await expect.poll(() => screen.queryAllByRole('listitem').length).toBe(1);
});
