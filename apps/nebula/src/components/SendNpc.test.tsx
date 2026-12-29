import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/server';
import { useView } from '~/stores/view';
import { mark } from '~/test/fixtures';
import { renderNebula } from '~/test/render';
import { SendNpc } from './SendNpc';

const npc = { id: '11111111-1111-4111-8111-111111111111', name: 'Adele' };
const place = '22222222-2222-4222-8222-222222222222';

it('sends the NPC to the very position of the place picked, once confirmed', async () => {
  const sent = vi.fn();
  server.use(
    http.get(`*/api/items/${place}`, () =>
      HttpResponse.json({
        object_type: 'poi_village',
        object_uuid: place,
        object_data: { name: 'M0001', parent_id: 'planet', position: { x: 1, y: 2, z: 3 } },
      }),
    ),
    http.post('*/api/npc/*', async ({ request }) => {
      sent(await request.json());
      return HttpResponse.json({ error: 'CONFLICT', message: 'busy' }, { status: 409 });
    }),
  );
  renderNebula(
    <SendNpc npc={npc} destination={mark({ id: place, name: 'M0001' })} onDone={vi.fn()} />,
    { view: { sending: npc } },
  );
  const send = await screen.findByRole('button', { name: 'Send' });
  await waitFor(() => expect(send).toBeEnabled());
  expect(sent).not.toHaveBeenCalled();
  await userEvent.click(send);
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith({
      kind: 'go_to_position',
      position: { x: 1, y: 2, z: 3 },
      frame: 'planet',
    }),
  );
  // Refused: the choice stays, to try again.
  expect(useView.getState().sending).toEqual(npc);
});

it('asks for a place first, and can be given up', async () => {
  const onDone = vi.fn();
  renderNebula(<SendNpc npc={npc} destination={null} onDone={onDone} />, {
    view: { sending: npc },
  });
  expect(await screen.findByRole('status')).toHaveTextContent('where Adele should go');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(useView.getState().sending).toBeNull();
  expect(onDone).toHaveBeenCalled();
});
