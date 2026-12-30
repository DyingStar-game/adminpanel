import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lawIds, simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { ZoneSheet } from './ZoneSheet';

const planet = body();
const there = world({ marks: [mark({ id: simulationIds.m0002, name: 'M0002', at: [1, 0, 0] })] });

const zone = (id: string) =>
  renderNebula(<ZoneSheet id={id} world={there} body={planet} />, {
    permissions: ['law.write'],
    view: { selection: { kind: 'zone', id } },
  });

it('takes up a zone someone drew where it is, to move it', async () => {
  useInProcessBff();
  zone(lawIds.square);
  await userEvent.click(await screen.findByRole('button', { name: 'Move or resize' }));
  expect(useView.getState()).toMatchObject({
    desk: 'zones',
    drawing: { id: lawIds.square, name: 'Market square', radiusM: 60, at: expect.any(Array) },
  });
});

it('leaves alone those the game made', async () => {
  useInProcessBff();
  zone(lawIds.depot);
  expect(await screen.findByText(/^The game made it/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Move or resize' })).not.toBeInTheDocument();
});
