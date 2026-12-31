import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useInProcessBff } from '@/test/bff';
import { renderNebula } from '~/test/render';
import { TreasuryPanel } from './TreasuryPanel';

it('says what is left to pay the deliveries, and when it was filled', async () => {
  useInProcessBff();
  renderNebula(<TreasuryPanel />, { permissions: ['simulation.view'] });
  expect(await screen.findByText(/money is issued to fill it/)).toBeInTheDocument();
  expect(await screen.findByText('+1,000,000 credits')).toBeInTheDocument();
});

it('says when the balance cannot be read', async () => {
  const { universesimulator } = useInProcessBff();
  universesimulator.data.treasuryBalance = null;
  renderNebula(<TreasuryPanel />, { permissions: ['simulation.view'] });
  expect(await screen.findByText('Unknown for now')).toBeInTheDocument();
});
