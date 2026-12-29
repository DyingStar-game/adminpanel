import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { network, stock, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { ChainSheet } from './ChainSheet';

const ore = (over: Parameters<typeof stock>[0]) => stock({ resourceId: ids.oreFer, ...over });

it('says where the resource jams, who lacks it and why, and goes to the village', async () => {
  useInProcessBff();
  const net = network({
    villages: [
      village('Thirsty', [ore({ available: 0 })]),
      village('Rich', [ore({ available: 900 })]),
      village('Alone', [ore({ available: 10, autonomyHours: 3 })]),
    ],
    activeLegs: [
      {
        legId: 'l',
        resourceId: ids.oreFer,
        fromVillageId: 'Rich',
        toVillageId: 'Thirsty',
        quantity: 250,
        status: 'published',
      },
    ] as never,
  });
  renderNebula(<ChainSheet id={ids.oreFer} world={world({ network: net })} />, {
    permissions: ['simulation.view'],
  });
  expect(await screen.findByRole('heading', { name: 'Iron ore' })).toBeInTheDocument();
  expect(screen.getByText(/^2 villages lack it\./)).toBeInTheDocument();
  expect(screen.getByText('it jams here')).toBeInTheDocument();
  expect(screen.getByText('250 kg offered as missions, not delivered yet')).toBeInTheDocument();
  expect(screen.getByText('no open route leads to it')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Thirsty/ }));
  expect(useView.getState().selection).toEqual({ kind: 'village', id: 'Thirsty' });
});

it('has nothing to explain when everyone has enough', async () => {
  useInProcessBff();
  const net = network({ villages: [village('Rich', [ore({ available: 900 })])] });
  renderNebula(<ChainSheet id={ids.oreFer} world={world({ network: net })} />, {
    permissions: ['simulation.view'],
  });
  expect(await screen.findByText('Everyone who needs it has enough.')).toBeInTheDocument();
  expect(screen.queryByText('it jams here')).not.toBeInTheDocument();
});
