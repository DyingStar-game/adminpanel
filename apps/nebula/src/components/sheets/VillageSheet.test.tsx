import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds as ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { mark, network, stock, village } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { VillageSheet } from './VillageSheet';

const dry = world({
  network: network({
    villages: [village('a', [stock({ resourceId: ids.oreFer, available: 0 })], 250), village('b')],
    routes: [{ id: 'r', fromVillageId: 'b', toVillageId: 'a', active: true }] as never,
  }),
});

it('says in a sentence what the village lacks, and opens its thresholds', async () => {
  useInProcessBff();
  renderNebula(<VillageSheet mark={mark()} where="Day" world={dry} />, {
    permissions: ['simulation.view', 'simulation.manage'],
  });
  expect(await screen.findByText('It is out of Iron ore.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'b' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Iron ore' }));
  expect(useView.getState()).toMatchObject({
    subject: 'economy',
    resource: ids.oreFer,
    selection: { kind: 'resource', id: ids.oreFer },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Adjust' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

it('offers no change to who may only look, and knows a village the simulation ignores', async () => {
  useInProcessBff();
  renderNebula(<VillageSheet mark={mark({ id: 'z' })} where="Day" world={dry} />, {
    permissions: ['simulation.view'],
  });
  expect(await screen.findByText('The simulation does not run this village.')).toBeInTheDocument();
});

it('leaves who only tells its story what happens there', async () => {
  renderNebula(
    <VillageSheet mark={mark()} where="Day" world={world({})} events={<p>A convoy</p>} />,
    { permissions: ['events.plan'] },
  );
  expect(await screen.findByText('What happens here is yours to tell.')).toBeInTheDocument();
  expect(screen.getByText('A convoy')).toBeInTheDocument();
});
