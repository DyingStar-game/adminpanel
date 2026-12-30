import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { network, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { OrdersPanel } from './OrdersPanel';

const there = world({
  network: network({
    villages: [
      { ...village(simulationIds.c0001), name: 'C0001' },
      { ...village(simulationIds.f0001), name: 'F0001' },
      { ...village(simulationIds.m0002), name: 'M0002' },
    ],
  }),
});

it('lists the deliveries by what became of them, each opening its story', async () => {
  useInProcessBff();
  renderNebula(<OrdersPanel world={there} />, { permissions: ['simulation.view'] });
  await userEvent.click(await screen.findByRole('button', { name: /C0001 → M0002/ }));
  expect(useView.getState().selection).toEqual({ kind: 'order', id: simulationIds.waterOrder });
  await userEvent.click(screen.getByRole('button', { name: 'Failed' }));
  expect(await screen.findByText('No delivery here.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send a delivery' })).not.toBeInTheDocument();
});
