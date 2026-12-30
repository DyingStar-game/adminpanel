import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { organisationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { renderNebula } from '~/test/render';
import { MoneyPanel } from './MoneyPanel';

it('says how much money there is and who holds it', async () => {
  useInProcessBff();
  renderNebula(<MoneyPanel />, { permissions: ['economie.dashboard', 'social.moderate'] });
  expect(await screen.findByText('10,590 credits')).toBeInTheDocument();
  expect(screen.getAllByRole('img')).toHaveLength(2);
  expect(await screen.findByRole('button', { name: /ddurieux/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Corporations' }));
  await userEvent.click(await screen.findByRole('button', { name: /Deep Core Mining/ }));
  expect(useView.getState().selection).toEqual({ kind: 'corporation', id: ids.mining });
});
