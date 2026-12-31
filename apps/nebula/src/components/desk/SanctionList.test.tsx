import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { SanctionList } from './SanctionList';

it('has the sanctions in force, and lifts one once confirmed', async () => {
  const { social } = useInProcessBff();
  renderNebula(<SanctionList />, { permissions: ['social.moderate'] });
  expect(await screen.findByRole('link', { name: 'griefer42' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Lift' }));
  expect(social.writes).toHaveLength(0);
  await userEvent.click(await screen.findByRole('button', { name: /^Lift/ }));
  await expect.poll(() => social.writes.length).toBe(1);
});
