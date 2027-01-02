import { expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { Permission } from '@dyingstar-admin/schemas';
import { ids } from '@dyingstar-admin/testing';
import { useInProcessBff } from '@/test/bff';
import { server } from '@/test/server';
import { useItemActions } from '@/stores/itemActions';
import { NOWHERE, type Placing } from '~/lib/placing';
import { useView } from '~/stores/view';
import { body, mark } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { PlaceObject } from './PlaceObject';

const planet = body({ id: ids.planet });
const around = world({ marks: [mark({ id: 'depot', at: [0, 1e-6, 1], altitude: 12 })] });
const truck: Placing = {
  ...NOWHERE,
  at: [0, 0, 1],
  act: 'move',
  of: { kind: 'vehicle', id: ids.vehicle },
  name: 'Truck',
};
const useShown = (placing: Placing, more: Permission[] = []) => {
  const bff = useInProcessBff();
  renderNebula(<PlaceObject world={around} body={planet} />, {
    permissions: ['persistence.read', 'persistence.write', ...more],
    view: { placing },
  });
  return bff;
};
/** The truck as the game would now save it. */
const saved = async () =>
  (
    (await (await fetch(`http://localhost:3000/api/items/${ids.vehicle}`)).json()) as {
      object_data: { parent_id: string; position: { z: number }; pilot_uuid: string };
    }
  ).object_data;

it('waits for a click on the ground', async () => {
  useShown({ ...truck, at: null });
  expect(await screen.findByText(/^Click the ground/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Move here' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(useView.getState().placing).toBeNull();
});

it('moves a thing in two clicks, over the ground there, and nothing else of it', async () => {
  useShown(truck);
  await userEvent.click(await screen.findByRole('button', { name: 'Move here' }));
  expect((await saved()).position.z).toBeLessThan(0);
  await userEvent.click(screen.getByRole('button', { name: 'Move here' }));
  // The check may have something to say: it is then done by asking again.
  await expect
    .poll(
      () => !useView.getState().placing || !!screen.queryByRole('button', { name: 'Do it anyway' }),
    )
    .toBe(true);
  if (useView.getState().placing) {
    await userEvent.click(screen.getByRole('button', { name: 'Do it anyway' }));
    await userEvent.click(screen.getByRole('button', { name: 'Move here' }));
  }
  await expect.poll(() => useView.getState().placing).toBeNull();
  const now = await saved();
  // 12 m of ground there, and the metre a vehicle is dropped from.
  expect(now).toMatchObject({ parent_id: ids.planet, position: { z: 6e6 + 13 } });
  expect(now.pilot_uuid).toBe(ids.player);
});

it('copies a thing with what it holds, and picks the copy', async () => {
  useShown({ ...truck, act: 'copy' });
  await userEvent.click(await screen.findByRole('button', { name: 'Copy here' }));
  expect(await screen.findByText(/with the \d+ things inside/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Copy here' }));
  await expect.poll(() => useView.getState().selection?.kind).toBe('vehicle');
  expect(useView.getState().selection?.id).not.toBe(ids.vehicle);
});

it('hands a new thing over to its card, with its place', async () => {
  useShown({
    ...truck,
    act: 'new',
    of: null,
    scene: { scenename: 'scenes/box.tscn', objectType: 'box' },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Fill in its card' }));
  expect(useItemActions.getState().action).toMatchObject({
    kind: 'create',
    objectType: 'box',
    place: { scenename: 'scenes/box.tscn', preset: { parentId: ids.planet } },
  });
  useItemActions.getState().close();
});

it('takes nothing out of a thing that is itself inside another', async () => {
  useShown({ ...truck, of: { kind: 'object', id: ids.orphanComponent } });
  expect(await screen.findByText(/^It is inside something/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Move here' })).not.toBeInTheDocument();
});

it('moves a player in the game too, onto the ground clicked', async () => {
  let sent: unknown;
  useShown({ ...truck, of: { kind: 'player', id: ids.vehicle } }, ['simulation.manage']);
  server.use(
    http.post('*/api/events/players/:id/move', async ({ request }) => {
      sent = await request.json();
      return new HttpResponse(null, { status: 202 });
    }),
  );
  expect(await screen.findByText(/moved there too/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Move here' }));
  await userEvent.click(screen.getByRole('button', { name: 'Move here' }));
  await expect.poll(() => sent).toEqual({ planet: 'tarsis_3', x: 0, y: 0, z: 1 });
});
