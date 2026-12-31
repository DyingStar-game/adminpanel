import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { EnginePill } from './EnginePill';

it('shows whether the world runs, and pauses it in two clicks', async () => {
  const user = userEvent.setup();
  useInProcessBff();
  renderNebula(<EnginePill />, { permissions: ['simulation.view', 'simulation.manage'] });
  await user.click(await screen.findByRole('button', { name: /Running/ }));
  await user.click(screen.getByRole('button', { name: 'Pause the world' }));
  expect(screen.getByRole('alert')).toHaveTextContent('No more orders');
  await user.click(screen.getByRole('button', { name: 'Yes, pause it' }));
  expect(await screen.findByRole('button', { name: 'Start again' })).toBeInTheDocument();
});

it('only informs an account that may not manage', async () => {
  useInProcessBff();
  renderNebula(<EnginePill />, { permissions: ['simulation.view'] });
  await userEvent.click(await screen.findByRole('button', { name: /Running/ }));
  expect(screen.queryByRole('button', { name: 'Pause the world' })).not.toBeInTheDocument();
});
