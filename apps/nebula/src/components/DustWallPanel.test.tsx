import { expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/server';
import { useView } from '~/stores/view';
import { useInProcessBff } from '@/test/bff';
import { body } from '~/test/fixtures';
import { renderNebula, world } from '~/test/render';
import { DustWallPanel } from './DustWallPanel';

let home: string | undefined;
vi.mock('~/hooks/useWorld', () => ({ useSimulatedBody: () => home }));

it('is only for the body the villages are on', async () => {
  useInProcessBff();
  renderNebula(<DustWallPanel world={world()} body={body()} />);
  expect(await screen.findByText('Only on the body of the villages.')).toBeInTheDocument();
});

it('calls a wall where one clicks, after saying what it does', async () => {
  home = body().id;
  let sent: unknown;
  server.use(
    http.post('*/api/events/dust-walls', async ({ request }) => {
      sent = await request.json();
      return new HttpResponse(null, { status: 201 });
    }),
  );
  renderNebula(<DustWallPanel world={world()} body={body()} />);
  await screen.findByText('Click the map where it is to pass.');
  act(() => useView.getState().pointAt([0, 1, 0]));
  await userEvent.click(screen.getByRole('button', { name: 'Call it here' }));
  expect(sent).toBeUndefined();
  await userEvent.click(screen.getByRole('button', { name: 'Yes, call it' }));
  await expect.poll(() => sent).toEqual({ position: { x: 0, y: 6e6, z: 0 } });
});
