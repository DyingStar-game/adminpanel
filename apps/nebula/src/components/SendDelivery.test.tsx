import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { network, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { SendDelivery } from './SendDelivery';

const there = world({
  network: network({
    villages: [
      { ...village(simulationIds.c0001), name: 'C0001' },
      { ...village(simulationIds.f0001), name: 'F0001' },
      { ...village(simulationIds.m0002), name: 'M0002' },
    ],
  }),
});

it('says where it leaves from and what it pays before anything is ordered', async () => {
  const { universesimulator } = useInProcessBff();
  const done = vi.fn();
  const orders = () => universesimulator.writes.filter((w) => w.call.endsWith('/orders'));
  renderNebula(<SendDelivery world={there} to={simulationIds.f0001} onDone={done} />, {
    view: { resource: simulationIds.water },
  });
  await userEvent.type(await screen.findByRole('spinbutton'), '2000');
  expect(await screen.findByText(/pays 2,100 credits/)).toBeInTheDocument();
  expect(screen.getByText(/only has 1,000 now/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(orders()).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  await expect.poll(() => done.mock.calls.length).toBe(1);
  expect(orders()).toHaveLength(1);
  expect(useView.getState().selection?.kind).toBe('order');
});

it('says when nobody can supply it', async () => {
  useInProcessBff();
  renderNebula(
    <SendDelivery world={there} to="0b1d0000-0000-4000-8000-000000000000" onDone={vi.fn()} />,
    { view: { resource: simulationIds.water } },
  );
  await userEvent.type(await screen.findByRole('spinbutton'), '5');
  expect(await screen.findByRole('alert')).toHaveTextContent(/No village has that much/);
  expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();
});
