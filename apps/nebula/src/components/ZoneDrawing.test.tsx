import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { simulationIds } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { useView } from '~/stores/view';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { ZoneDrawing } from './ZoneDrawing';

const planet = body();
const there = world({ marks: [mark({ id: simulationIds.m0002, name: 'M0002', at: [1, 0, 0] })] });
const places = [{ placeId: simulationIds.m0002, radiusM: 1000 }];
const draft = { id: null, name: '', at: [1, 0, 0] as [number, number, number], radiusM: 30 };

it('saves a zone in the village it was clicked in', async () => {
  const { law } = useInProcessBff();
  renderNebula(<ZoneDrawing world={there} body={planet} places={places} />, {
    permissions: ['law.write'],
    view: { drawing: draft },
  });
  expect(await screen.findByText(/^In M0002/)).toBeInTheDocument();
  const save = screen.getByRole('button', { name: 'Save the zone' });
  expect(save).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox'), 'Landing pad');
  await expect.poll(() => save.hasAttribute('disabled')).toBe(false);
  await userEvent.click(save);
  await expect.poll(() => useView.getState().selection?.kind).toBe('zone');
  expect(law.writes).toMatchObject([
    {
      call: 'POST /zones',
      body: { placeId: simulationIds.m0002, name: 'Landing pad', eastM: 0, northM: 0 },
    },
  ]);
  expect(useView.getState().drawing).toBeNull();
});

it('refuses the desert, and lets go', async () => {
  useInProcessBff();
  renderNebula(<ZoneDrawing world={there} body={planet} places={places} />, {
    permissions: ['law.write'],
    view: { drawing: { ...draft, name: 'Far', at: [0, 1, 0] } },
  });
  expect(await screen.findByText(/^Too far from any village/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save the zone' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(useView.getState().drawing).toBeNull();
});
