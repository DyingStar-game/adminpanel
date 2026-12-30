import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { OffencesPanel } from './OffencesPanel';

it('keeps to the offences that ended one way', async () => {
  useInProcessBff();
  renderNebula(<OffencesPanel />, { permissions: ['law.write'] });
  expect(await screen.findByText('You break it, you pay for it')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: 'Pardoned' }));
  await expect.poll(() => screen.queryByText('You break it, you pay for it')).toBeNull();
});
