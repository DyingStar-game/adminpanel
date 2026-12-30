import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { network, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { OrderSheet } from './OrderSheet';

const there = world({
  network: network({
    villages: [
      { ...village(simulationIds.c0001), name: 'C0001' },
      { ...village(simulationIds.f0001), name: 'F0001' },
      { ...village(simulationIds.m0002), name: 'M0002' },
    ],
  }),
});

it('tells why it was ordered and what it pays, and withdraws it in two clicks', async () => {
  const { universesimulator } = useInProcessBff();
  renderNebula(<OrderSheet id={simulationIds.waterOrder} world={there} />, {
    permissions: ['simulation.view', 'simulation.manage'],
  });
  expect(await screen.findByText(/^Ordered because it ran short/)).toBeInTheDocument();
  expect(screen.getByText('3,760 credits')).toBeInTheDocument();
  expect(screen.getByText('F0001 → M0002')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel the delivery' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/orders it again/);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel the delivery' }));
  expect(await screen.findByText(/It was cancelled/)).toBeInTheDocument();
  expect(universesimulator.writes).toHaveLength(1);
});

it('says when the simulation does not answer for it', async () => {
  useInProcessBff();
  renderNebula(<OrderSheet id="0b1d0000-0000-4000-8000-000000000000" world={there} />);
  expect(await screen.findByText(/does not answer/)).toBeInTheDocument();
});
