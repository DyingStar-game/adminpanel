import { expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { SubjectDock } from './SubjectDock';

it('offers the subjects the account may read, one at a time', async () => {
  useInProcessBff();
  renderNebula(<SubjectDock bodyId="planet" />, { permissions: ['simulation.view'] });
  const economy = await screen.findByRole('button', { name: 'Economy' });
  expect(screen.queryByRole('button', { name: 'Players' })).not.toBeInTheDocument();
  await userEvent.click(economy);
  expect(useView.getState().subject).toBe('economy');
  await waitFor(() => expect(economy).toHaveAttribute('aria-pressed', 'true'));
});
