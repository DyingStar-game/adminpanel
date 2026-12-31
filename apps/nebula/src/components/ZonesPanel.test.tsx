import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { ZonesPanel } from './ZonesPanel';

const planet = body();
const there = world({ marks: [mark({ id: simulationIds.m0002, name: 'M0002', at: [1, 0, 0] })] });

it('finds a zone by name and flies over it', async () => {
  useInProcessBff();
  renderNebula(<ZonesPanel world={there} body={planet} />, {
    permissions: ['law.write'],
    view: { desk: 'zones' },
  });
  expect(await screen.findAllByRole('listitem')).toHaveLength(2);
  await userEvent.type(screen.getByRole('searchbox'), 'market');
  await userEvent.click(screen.getByRole('button', { name: /^Market square/ }));
  expect(useView.getState()).toMatchObject({
    selection: { kind: 'zone', id: lawIds.square },
    target: { metresPerPixel: 0.75 },
  });
});

it('starts drawing one', async () => {
  useInProcessBff();
  renderNebula(<ZonesPanel world={there} body={planet} />, {
    permissions: ['law.write'],
    view: { desk: 'zones' },
  });
  await screen.findAllByRole('listitem');
  await userEvent.click(screen.getByRole('button', { name: 'Draw a zone' }));
  expect(screen.getByRole('status')).toHaveTextContent('Click the ground');
});
